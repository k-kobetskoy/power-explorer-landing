---
title: "Power Explorer 0.0.4: now on macOS and in your browser"
description: "The first release with a Mac app and a Chrome and Edge extension, plus a rebuilt query builder."
date: 2026-12-23
image: ./release-0-0-4/extension.webp
imageAlt: "Power Explorer in a browser tab with a query for support cases"
---

Version 0.0.4 is the first one that runs outside Windows. There is a Mac app, and there is an extension for Chrome and Edge. All three are built from the same code, so you get the same query builder in each.

## Three ways to run it

- **Windows:** an installer, as before. The app offers new versions itself.
- **macOS:** separate files for Apple silicon and Intel. The app tells you about a new version, and for now you download it by hand.
- **Chrome and Edge:** an extension that opens as a full page in a tab.

The files are not signed, so Windows and macOS show a warning on first launch. The [download page](/download/) has the steps for each system.

![Power Explorer in a browser tab with a query for support cases](./release-0-0-4/extension.webp)
*The extension with a query for support cases. The data is made up.*

## A new interface

The whole interface is new, with a light and a dark theme. It can also follow the theme of your system.

## What is new in the builder

### Totals in the forms

Build aggregate queries in the same forms as the rest of the query. Group by a column, then count, sum, average or take the smallest and largest value without writing XML.

![Accounts grouped by industry with a count and total revenue](../../images/home/totals.webp)
*Accounts by industry: a count and the total revenue.*

### Operators that fit the column

The operator list follows the column type. Lookups, date-only columns, multi-select choices and hierarchies each get the operators that work for them.

### Compare two columns

A condition can compare a column with another column instead of a typed value, for example `modifiedon` with `createdon`.

### Checks before you run

Unknown tables and columns, wrong value formats, alias clashes and combinations Dataverse rejects are marked before the query is sent. When Execute is off, it tells you why.

![Two errors marked in the query, and a tooltip on Execute that lists them](../../images/home/checks.webp)
*A wrong column name and a wrong value. The tooltip on Execute lists both.*

### Name hints in the XML editor

The editor suggests table and column names from your environment as you type, and the values an attribute accepts.

### Undo and redo

Take back a change in the builder, or bring it again, up to 100 steps.

### Turn a node off

Press `Ctrl+/` (`Cmd+/` on macOS) on a node and it is no longer sent. It stays in the query as a comment, so you can turn it on again later:

```xml
<fetch top="50">
  <entity name="account">
    <attribute name="name" />
    <filter type="and">
      <condition attribute="revenue" operator="gt" value="1000000" />
      <!-- off: <condition attribute="createdon" operator="last-x-months" value="6" /> -->
    </filter>
  </entity>
</fetch>
```

### Many-to-many links

1. Add a link and type the name of the related table.
2. Pick a relationship from the N:N group.
3. Both links, through the table in the middle, are added for you.

### Your own shortcuts

Execute, Parse, Undo and other main actions have keyboard shortcuts, and you can change them in Settings.
