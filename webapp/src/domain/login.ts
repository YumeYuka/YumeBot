const token = /^[a-f0-9]{32}$/;

export type LoginTicket = { event: "uid_login_ticket"; state: string; ticket: string };

export function requestState(url: URL) {
  const state = url.searchParams.get("state");
  return state && token.test(state) ? state : undefined;
}

export function loginRequest(url: URL, endpoint?: string) {
  const state = requestState(url);
  if (!state || url.searchParams.get("login") === "off") return null;
  const ticket = new URLSearchParams(url.hash.slice(1)).get("ticket");
  if (ticket !== null) {
    if (!token.test(ticket)) return null;
    const payload: LoginTicket = { event: "uid_login_ticket", state, ticket };
    return { payload };
  }

  if (!endpoint || !URL.canParse(endpoint)) return null;
  const destination = new URL(endpoint);
  if (destination.protocol !== "https:" || destination.username || destination.password)
    return null;
  destination.searchParams.set("state", state);
  return { href: destination.href };
}
