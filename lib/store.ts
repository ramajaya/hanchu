import { randomBytes } from "node:crypto";
import type { z } from "zod";
import { db, transaction } from "./db";
import { HttpError } from "./http-error";
import { splitEqually } from "./money";
import { MAX_MEMBERS, type HomeState, type Member } from "./types";
import type { expenseInput, homeInput, paymentInput } from "./validation";

export type Home = { id: string; name: string };

const isDuplicate = (error: unknown) => (error as { code?: string })?.code === "23505";

/** Every read and write goes through here first: no valid token, no home. */
export async function requireHome(token: string): Promise<Home> {
  const { rows } = await db().query<Home>("select id, name from homes where token = $1", [token]);
  if (!rows[0]) throw new HttpError(404, "This home link doesn't work. Ask a roommate for a new one.");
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
      "insert into homes (name, token) values ($1, $2) returning id",
      [input.name, token],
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
  const [members, expenses, payments] = await Promise.all([
    getMembers(home.id),
    db().query(
      `select e.id, e.title, e.amount_cents as "amountCents", e.date::text, e.category,
              e.payer_id as "payerId", e.added_by as "addedBy", e.created_at as "createdAt",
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
  ]);
  return {
    name: home.name,
    members,
    expenses: expenses.rows,
    payments: payments.rows,
    aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY),
  };
}

export async function addMember(home: Home, name: string): Promise<Member> {
  try {
    return await transaction(async (client) => {
      // Lock the home so two people joining at once can't take the same place.
      await client.query("select 1 from homes where id = $1 for update", [home.id]);
      const { rows } = await client.query<{ count: number }>(
        "select count(*)::int as count from members where home_id = $1",
        [home.id],
      );
      if (rows[0].count >= MAX_MEMBERS) {
        throw new HttpError(400, `This home already has ${MAX_MEMBERS} people, which is the limit.`);
      }
      const added = await client.query<Member>(
        "insert into members (home_id, name, position) values ($1, $2, $3) returning id, name",
        [home.id, name, rows[0].count + 1],
      );
      return added.rows[0];
    });
  } catch (error) {
    if (isDuplicate(error)) {
      throw new HttpError(409, `${name} is already in this home. Tap that name instead.`);
    }
    throw error;
  }
}

/** Checks everyone belongs to this home, then splits in home order so rounding is predictable. */
async function prepareShares(home: Home, input: z.infer<typeof expenseInput>) {
  const members = await getMembers(home.id);
  const known = new Set(members.map((m) => m.id));
  if (![input.payerId, input.addedBy, ...input.memberIds].every((id) => known.has(id))) {
    throw new HttpError(400, "Someone on this expense isn't in this home.");
  }
  const ticked = new Set(input.memberIds);
  return splitEqually(
    input.amountCents,
    members.filter((m) => ticked.has(m.id)).map((m) => m.id),
  );
}

const insertShares = `insert into expense_shares (expense_id, member_id, share_cents)
  select $1, * from unnest($2::uuid[], $3::int[])`;

export async function createExpense(home: Home, input: z.infer<typeof expenseInput>) {
  const shares = await prepareShares(home, input);
  await transaction(async (client) => {
    // The id comes from the browser, so retrying after a dropped connection can't add it twice.
    const inserted = await client.query(
      `insert into expenses (id, home_id, title, amount_cents, date, category, payer_id, added_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing`,
      [input.id, home.id, input.title, input.amountCents, input.date, input.category, input.payerId, input.addedBy],
    );
    if (inserted.rowCount === 0) return;
    await client.query(insertShares, [
      input.id,
      shares.map((s) => s.memberId),
      shares.map((s) => s.shareCents),
    ]);
  });
}

export async function updateExpense(home: Home, input: z.infer<typeof expenseInput>) {
  const shares = await prepareShares(home, input);
  await transaction(async (client) => {
    const updated = await client.query(
      `update expenses set title = $3, amount_cents = $4, date = $5, category = $6, payer_id = $7
       where id = $1 and home_id = $2`,
      [input.id, home.id, input.title, input.amountCents, input.date, input.category, input.payerId],
    );
    if (updated.rowCount === 0) throw new HttpError(404, "Someone already deleted this expense.");
    await client.query("delete from expense_shares where expense_id = $1", [input.id]);
    await client.query(insertShares, [
      input.id,
      shares.map((s) => s.memberId),
      shares.map((s) => s.shareCents),
    ]);
  });
}

export async function deleteExpense(home: Home, id: string) {
  await db().query("delete from expenses where id = $1 and home_id = $2", [id, home.id]);
}

export async function createPayment(home: Home, input: z.infer<typeof paymentInput>) {
  const known = new Set((await getMembers(home.id)).map((m) => m.id));
  if (!known.has(input.fromId) || !known.has(input.toId) || input.fromId === input.toId) {
    throw new HttpError(400, "A payment needs two different people from this home.");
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
