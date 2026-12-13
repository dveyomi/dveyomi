# Categories: design (step 3 of 5)

Agreed on the canvas (rows "Categories: tidier list, ⋯ on each card, + to add").

## Goals
- Every category has its **own colour** (8 categorical colours, light and dark) and an **icon**. Existing
  categories get colours picked for them (owner's answer: "Pick colours for me"): a category with no saved
  colour takes the next colour in name order, so no database change is needed.
- The analytics donut and its list use each category's own colour, so a category is the same colour everywhere.
- Budget list: Needs and Wants, each row with its tinted icon, name, what's left and a thin bar in its colour,
  and a **⋯** button (44px) opening **Edit** and **Delete category**. Tapping the row opens the category.
- **Add category** text button by the Categories heading opens a New category screen.
- New / Edit category screen: name (the icon follows the name until you pick one), icon grid, Need / Want,
  colour swatches. Saving a new category opens Edit budget on it so you can give it an amount.

## Approaches
1. Store colours now with a migration: needs a live database update the owner must approve.
2. **Fallback colours by name order, saved once you edit (chosen):** works on the live database as it is.
3. Colour by rank in each chart (today): a category changes colour between months.

## Builder's calls
- The budget amount is set on the existing Edit budget screen (it already handles "from this period" rules);
  the category screen links there rather than duplicating it.
- The rename sheet is replaced by the Edit screen.
