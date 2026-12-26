import { randomBytes, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { z } from "zod";
import { firstRepeat, nextMonthly, todayIn } from "./dates";
import { db, transaction } from "./db";
import { HttpError } from "./http-error";
import { splitEqually } from "./money";
import { MAX_MEMBERS, type GroupKind, type HomeState, type Member, type Recurring, type Share, type Split } from "./types";
import type { expenseInput, homeInput, paymentInput } from "./validation";

export type Home = { id: string; name: string; kind: GroupKind };

const isDuplicate = (error: unknown) => (error as { code?: string })?.code === "23505";

/** Makes changes to one home wait for each other until the transaction ends. */
const lockHome = (client: PoolClient, home: Home) =>
  client.query("select 1 from homes where id = $1 for update", [home.id]);

/** Every read and write goes through here first: no valid token, no home. */
export async function requireHome(token: string): Promise<Home> {
  const { rows } = await db().query<Home>("select id, name, kind from homes where token = $1", [token]);
  if (!rows[0]) throw new HttpError(404, "This link doesn't work. Ask someone in the group to send it again.");
  return rows[0];
}

export async function createHome(input: z.infer<typeof homeInput>) {
  const names = [input.you, ...input.roommates];
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
    throw new HttpError(400, "Two people have the same name. Please make each name different.");
  }
  const token = randomBytes(24).toString("base64url");
  return transaction(async (client) => {
    const home = await client.query<{ id: string }>(
      "insert into homes (name, token, kind) values ($1, $2, $3) returning id",
      [input.name, token, input.kind],
    );
    const members = await client.query<Member & { position: number }>(
      `insert into members (home_id, name, position)
       select $1, n.name, n.position from unnest($2::text[]) with ordinality as n(name, position)
       returning id, name, position`,
      [home.rows[0].id, names],
    );
    const you = members.rows.find((m) => Number(m.position) === 1)!;
    return { token, memberId: you.id };
  });
}

export async function getMembers(homeId: string): Promise<Member[]> {
  const { rows } = await db().query<Member>(
    "select id, name from members where home_id = $1 order by position",
    [homeId],
  );
  return rows;
}

export async function getState(home: Home): Promise<HomeState> {
  await addDueExpenses(home);
  const [members, expenses, payments, recurring] = await Promise.all([
    getMembers(home.id),
    db().query(
      `select e.id, e.title, e.amount_cents as "amountCents", e.date::text, e.category,
              e.payer_id as "payerId", e.added_by as "addedBy", e.created_at as "createdAt",
              e.split, e.recurring_id as "recurringId",
              json_agg(json_build_object('memberId', s.member_id, 'shareCents', s.share_cents)
                       order by m.position) as shares
       from expenses e
       join expense_shares s on s.expense_id = e.id
       join members m on m.id = s.member_id
       where e.home_id = $1
       group by e.id
       order by e.date desc, e.created_at desc`,
      [home.id],
    ),
    db().query(
      `select id, from_member as "fromId", to_member as "toId", amount_cents as "amountCents",
              date::text, created_at as "createdAt"
       from payments where home_id = $1 order by date desc, created_at desc`,
      [home.id],
    ),
    db().query<RecurringRow>(selectRecurring, [home.id]),
  ]);
  return {
    kind: home.kind,
    name: home.name,
    members,
    expenses: expenses.rows,
    payments: payments.rows,
    recurring: recurring.rows.map(({ dayOfMonth: _day, timeZone: _zone, ...repeat }) => repeat),
    aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY),
  };
}

export async function addMember(home: Home, name: string): Promise<Member> {
  try {
    return await transaction(async (client) => {
      // Two people joining at once must not take the same place.
      await lockHome(client, home);
      const { rows } = await client.query<{ count: number }>(
        "select count(*)::int as count from members where home_id = $1",
        [home.id],
      );
      if (rows[0].count >= MAX_MEMBERS) {
        throw new HttpError(400, `This group already has ${MAX_MEMBERS} people, which is the limit.`);
      }
      const added = await client.query<Member>(
        "insert into members (home_id, name, position) values ($1, $2, $3) returning id, name",
        [home.id, name, rows[0].count + 1],
      );
      return added.rows[0];
    });
  } catch (error) {
    if (isDuplicate(error)) {
      throw new HttpError(409, `${name} is already in this group. Tap that name instead.`);
    }
    throw error;
  }
}

type ExpenseInput = z.infer<typeof expenseInput>;

const MAX_RECURRING = 50;

/** Checks everyone belongs to this home, then works out each person's share in home order. */
async function prepareShares(home: Home, input: ExpenseInput): Promise<{ split: Split; shares: Share[] }> {
  const members = await getMembers(home.id);
  const custom = input.customShares;
  const sharing = custom ? custom.map((s) => s.memberId) : input.memberIds;
  const known = new Set(members.map((m) => m.id));
  if (![input.payerId, input.addedBy, ...sharing].every((id) => known.has(id))) {
    throw new HttpError(400, "Someone on this expense isn't in this group.");
  }
  if (custom) {
    // The amounts were already checked to add up to the total.
    const shares = members.flatMap((m) => custom.filter((s) => s.memberId === m.id));
    return { split: "custom", shares };
  }
  // Home order keeps rounding predictable.
  const people = members.filter((m) => sharing.includes(m.id)).map((m) => m.id);
  return { split: "equal", shares: splitEqually(input.amountCents, people) };
}

const insertShares = (client: PoolClient, expenseId: string, shares: Share[]) =>
  client.query(
    `insert into expense_shares (expense_id, member_id, share_cents)
     select $1, * from unnest($2::uuid[], $3::int[])`,
    [expenseId, shares.map((s) => s.memberId), shares.map((s) => s.shareCents)],
  );

/** Starts a monthly repeat from this expense and links the two. */
async function startRepeating(
  client: PoolClient,
  home: Home,
  input: ExpenseInput,
  { split, shares }: { split: Split; shares: Share[] },
) {
  if (!input.repeat) return;
  const { rows } = await client.query<{ count: number }>(
    "select count(*)::int as count from recurring where home_id = $1",
    [home.id],
  );
  if (rows[0].count >= MAX_RECURRING) {
    throw new HttpError(400, `A group can have up to ${MAX_RECURRING} repeating expenses.`);
  }
  const { timeZone } = input.repeat;
  await client.query(
    `with started as (
       insert into recurring (home_id, title, amount_cents, category, payer_id, added_by, split, shares,
                              day_of_month, next_date, time_zone)
       values ($2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id
     )
     update expenses set recurring_id = started.id from started where expenses.id = $1`,
    [
      input.id, home.id, input.title, input.amountCents, input.category, input.payerId, input.addedBy,
      split, JSON.stringify(shares), Number(input.date.slice(8)),
      firstRepeat(input.date, todayIn(timeZone)), timeZone,
    ],
  );
}

export async function createExpense(home: Home, input: ExpenseInput) {
  const prepared = await prepareShares(home, input);
  await transaction(async (client) => {
    // The id comes from the browser, so retrying after a dropped connection can't add it twice.
    const inserted = await client.query(
      `insert into expenses (id, home_id, title, amount_cents, date, category, payer_id, added_by, split)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (id) do nothing`,
      [
        input.id, home.id, input.title, input.amountCents, input.date, input.category,
        input.payerId, input.addedBy, prepared.split,
      ],
    );
    if (inserted.rowCount === 0) return;
    await insertShares(client, input.id, prepared.shares);
    await startRepeating(client, home, input, prepared);
  });
}

/** Changes this one expense. A monthly repeat it belongs to stays as it is. */
export async function updateExpense(home: Home, input: ExpenseInput) {
  const prepared = await prepareShares(home, input);
  await transaction(async (client) => {
    const updated = await client.query<{ recurring_id: string | null }>(
      `update expenses set title = $3, amount_cents = $4, date = $5, category = $6, payer_id = $7, split = $8
       where id = $1 and home_id = $2 returning recurring_id`,
      [
        input.id, home.id, input.title, input.amountCents, input.date, input.category,
        input.payerId, prepared.split,
      ],
    );
    if (updated.rowCount === 0) throw new HttpError(404, "Someone already deleted this expense.");
    await client.query("delete from expense_shares where expense_id = $1", [input.id]);
    await insertShares(client, input.id, prepared.shares);
    if (!updated.rows[0].recurring_id) await startRepeating(client, home, input, prepared);
  });
}

/** Changes a monthly repeat from its next date on. Expenses already added stay as they are. */
export async function updateRecurring(home: Home, input: ExpenseInput) {
  const { split, shares } = await prepareShares(home, input);
  await transaction(async (client) => {
    await lockHome(client, home);
    const { rows } = await client.query<{ next_date: string; time_zone: string }>(
      "select next_date::text, time_zone from recurring where id = $1 and home_id = $2",
      [input.id, home.id],
    );
    if (!rows[0]) throw new HttpError(404, "Someone already stopped this from repeating.");
    if (input.date < todayIn(rows[0].time_zone)) {
      throw new HttpError(400, "Please pick today or a later date for the next one.");
    }
    await client.query(
      `update recurring set title = $2, amount_cents = $3, category = $4, payer_id = $5, split = $6, shares = $7,
         next_date = $8::date,
         -- "The 31st" can fall on Feb 28. Only a date the user really changed moves the day.
         day_of_month = case when next_date = $8::date then day_of_month else extract(day from $8::date)::int end
       where id = $1`,
      [
        input.id, input.title, input.amountCents, input.category, input.payerId, split,
        JSON.stringify(shares), input.date,
      ],
    );
  });
}

export async function stopRecurring(home: Home, id: string) {
  await transaction(async (client) => {
    await lockHome(client, home);
    await client.query("delete from recurring where id = $1 and home_id = $2", [id, home.id]);
  });
}

type RecurringRow = Recurring & { dayOfMonth: number; timeZone: string };

const selectRecurring = `
  select id, title, amount_cents as "amountCents", category, payer_id as "payerId", added_by as "addedBy",
         split, shares, next_date::text as "nextDate", day_of_month as "dayOfMonth", time_zone as "timeZone"
  from recurring where home_id = $1 order by next_date, created_at`;

const isDue = (r: RecurringRow) => r.nextDate <= todayIn(r.timeZone);

/**
 * Adds every repeat that has come due, including any missed while nobody had the app open.
 * This runs when someone opens the home, so no paid scheduler is needed.
 */
async function addDueExpenses(home: Home): Promise<void> {
  const { rows } = await db().query<RecurringRow>(selectRecurring, [home.id]);
  if (!rows.some(isDue)) return;
  await transaction(async (client) => {
    // Two roommates opening the home together must not add the same month twice.
    await lockHome(client, home);
    const fresh = await client.query<RecurringRow>(selectRecurring, [home.id]);
    for (const repeat of fresh.rows.filter(isDue)) {
      const until = todayIn(repeat.timeZone);
      let date = repeat.nextDate;
      for (; date <= until; date = nextMonthly(date, repeat.dayOfMonth)) {
        const id = randomUUID();
        await client.query(
          `insert into expenses (id, home_id, title, amount_cents, date, category, payer_id, added_by, split, recurring_id)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            id, home.id, repeat.title, repeat.amountCents, date, repeat.category,
            repeat.payerId, repeat.addedBy, repeat.split, repeat.id,
          ],
        );
        await insertShares(client, id, repeat.shares);
      }
      await client.query("update recurring set next_date = $2 where id = $1", [repeat.id, date]);
    }
  });
}

export async function deleteExpense(home: Home, id: string) {
  await db().query("delete from expenses where id = $1 and home_id = $2", [id, home.id]);
}

export async function createPayment(home: Home, input: z.infer<typeof paymentInput>) {
  const known = new Set((await getMembers(home.id)).map((m) => m.id));
  if (!known.has(input.fromId) || !known.has(input.toId) || input.fromId === input.toId) {
    throw new HttpError(400, "A payment needs two different people from this group.");
  }
  await db().query(
    `insert into payments (id, home_id, from_member, to_member, amount_cents, date)
     values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing`,
    [input.id, home.id, input.fromId, input.toId, input.amountCents, input.date],
  );
}

export async function deletePayment(home: Home, id: string) {
  await db().query("delete from payments where id = $1 and home_id = $2", [id, home.id]);
}

/** Counts one use of `key` today. Returns false once the daily limit is reached. */
export async function useDaily(key: string, limit: number): Promise<boolean> {
  const { rowCount } = await db().query(
    `insert into daily_usage (key, day, count) values ($1, current_date, 1)
     on conflict (key, day) do update set count = daily_usage.count + 1
     where daily_usage.count < $2`,
    [key, limit],
  );
  return rowCount === 1;
}
