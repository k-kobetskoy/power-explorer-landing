---
title: "Power Explorer 0.1.0: bring back a closed tab"
description: "Reopen a tab you closed by mistake and switch the theme from the header. The grays and the query tree have a new look."
date: 2026-12-27
image: ./release-0-1-0/reopen-closed-tab.webp
imageAlt: 'Power Explorer with three tabs and the application menu open on "Reopen closed tab"'
---

Version 0.1.0 is a small release. The main addition is a way back to a tab you closed by mistake.

## Reopen a closed tab

Choose **Reopen closed tab** in the menu at the top right. The tab returns to its place with its environment, account and query. The results and the Undo history do not come back, so run the query again to see the rows.

In the desktop app you can also press `Ctrl+Shift+T` (`Cmd+Shift+T` on macOS). The browser keeps `Ctrl+Shift+T` for itself, so the extension has no default shortcut for this. You can set your own in Settings.

Power Explorer remembers the last 10 closed tabs until you close its window, or its browser tab in the case of the extension.

![Power Explorer with three tabs and the application menu open on "Reopen closed tab"](./release-0-1-0/reopen-closed-tab.webp)
*"Reopen closed tab" in the menu of the extension. The data is made up.*

## Theme in the header

A new button next to the menu switches between the System, Light and Dark themes. The same choice is still in Settings.

## A new look

- The grays are cooler in both themes.
- The left side, with the tree and the form, has its own shade, so it stands apart from the XML editor and the results.
- The eye that turns a node off has its own column on the left of the tree. It stays in the same place whether the node is on or off.
- Icons and buttons in the tree and the forms are larger.

## Small fixes

- In a narrow window, the buttons for a new tab and for the menu no longer go off screen.
- In a low window, Execute no longer slips below the bottom edge.
- In suggestion lists, Enter no longer picks a name just because the mouse pointer rests on it.
- The arrow keys keep working in the tree after you click the eye.
- A condition outside an `exists` or `in` link that compares with a column of that link is now marked as an error, because Dataverse rejects such a query.
