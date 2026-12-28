import GroupsPage from "@/app/groups/page";
import AddPage from "@/app/h/[token]/add/page";
import EditPage from "@/app/h/[token]/expense/[id]/page";
import HomePage from "@/app/h/[token]/page";
import EditRepeatingPage from "@/app/h/[token]/repeating/[id]/page";
import RepeatingPage from "@/app/h/[token]/repeating/page";
import SettlePage from "@/app/h/[token]/settle/page";
import TotalsPage from "@/app/h/[token]/totals/page";
import NewPage from "@/app/new/page";
import StartPage from "@/app/page";
import { HomeProvider } from "@/components/home-provider";
import { JoinGroup } from "@/components/join-group";
import { usePath } from "./navigation";

function GroupScreen({ page, id }: { page?: string; id?: string }) {
  switch (page) {
    case "add":
      return <AddPage />;
    case "settle":
      return <SettlePage />;
    case "totals":
      return <TotalsPage />;
    case "expense":
      return <EditPage key={id} />;
    case "repeating":
      return id ? <EditRepeatingPage key={id} /> : <RepeatingPage />;
    default:
      return <HomePage />;
  }
}

/** The same addresses as the website's app/ folder. Add new screens in both places. */
export function Screens() {
  const [first, token, page, id] = usePath().split("/").filter(Boolean);
  if (first === "h" && token) {
    return (
      <HomeProvider key={token} token={token}>
        <GroupScreen page={page} id={id} />
      </HomeProvider>
    );
  }
  if (first === "groups") return <GroupsPage />;
  if (first === "new") return <NewPage />;
  if (first === "join") return <JoinGroup />;
  return <StartPage />;
}
