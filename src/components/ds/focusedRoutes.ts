const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * Focused screens with their own close: the add/edit expense form (/expenses/new, /expenses/<uuid>),
 * voice, new trip, take out / edit cash, a recurring payment and a new one (E7, E8), new and edit category (/budget/categories/new,
 * /budget/<uuid>/edit), new and edit fund or debt, turning a fund into a trip, the period-end review (/review, /review/split), setting the
 * budget (/budget/edit, D8) covering an overspend (/budget/cover, D13), moving savings into funds (/budget/move, F6), Budget dates (I6), the CSV import and
 * feedback. Other /expenses/* pages keep the nav. The bottom nav is hidden on these so it never covers
 * Save (R80).
 */
const FOCUSED = new RegExp(
  `^/(?:expenses/(?:new|voice|trips/(?:new|${UUID}/before)|cash/(?:new|${UUID})|recurring/(?:new|${UUID})|${UUID})|budget/(?:categories/new|(?:funds|debts)/(?:new|${UUID}/edit)|funds/${UUID}/trip|${UUID}/edit|edit|cover|move)|review(?:/split)?|settings/(?:import|feedback|dates))$`,
  "i",
);

/** Whether `pathname` is a focused screen (no phone nav; TimezoneSync's prompt stays away too). */
export function isFocusedRoute(pathname: string): boolean {
  return FOCUSED.test(pathname);
}
