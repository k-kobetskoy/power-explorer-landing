---
title: "FetchXML joins: inner, outer, and records without related records"
description: "What inner and outer joins return in FetchXML, which way from and to point, and how to find records that have no related records, such as accounts without contacts."
date: 2026-12-30
image: ./fetchxml-joins/accounts-without-contacts.webp
imageAlt: "Query tree with an outer link to contact and the condition c.contactid null in the main filter. The result has one row, Northwind"
---

To find records without related records in FetchXML, join the related table with `link-type="outer"`, then keep the rows where its key is empty. The condition goes in the main filter, not inside the link. This query returns accounts without contacts:

```xml
<fetch>
  <entity name="account">
    <attribute name="name" />
    <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="outer" alias="c">
      <attribute name="fullname" />
    </link-entity>
    <filter>
      <condition entityname="c" attribute="contactid" operator="null" />
    </filter>
  </entity>
</fetch>
```

The rest of this article shows why it works, using two small tables with made-up data.

**account**

| accountid | name |
| :-- | :-- |
| a1 | Contoso |
| a2 | Fabrikam |
| a3 | Northwind |

**contact**

| fullname | parentcustomerid |
| :-- | :-- |
| Ana Silva | a1 |
| Ben Okafor | a1 |
| Chloe Martin | a2 |
| David Kim | (empty) |

Two rows matter most here: Northwind has no contacts, and David Kim has no account.

## Which way from and to point

A `link-entity` adds a second table to the query. Its two attributes say which columns must match:

- `from` is a column of the table you are adding, the one in the `name` of the `link-entity`.
- `to` is a column of the parent element, the table you already have.

So in `<link-entity name="contact" from="parentcustomerid" to="accountid">`, `parentcustomerid` belongs to `contact` and `accountid` belongs to `account`.

If you start from contacts and add the account, the two columns change places:

```xml
<fetch>
  <entity name="contact">
    <attribute name="fullname" />
    <link-entity name="account" from="accountid" to="parentcustomerid" link-type="outer" alias="a">
      <attribute name="name" />
    </link-entity>
  </entity>
</fetch>
```

| fullname | a.name |
| :-- | :-- |
| Ana Silva | Contoso |
| Ben Okafor | Contoso |
| Chloe Martin | Fabrikam |
| David Kim | (empty) |

If you mix them up in the first query, Dataverse looks for `parentcustomerid` in the wrong table and answers with an error: `'Account' entity doesn't contain attribute with Name = 'parentcustomerid'`.

One trap if you also write C#: in `QueryExpression`, `LinkFromAttributeName` and `LinkToAttributeName` have [the opposite meaning](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/reference/link-entity).

## Inner join: only the rows that match

```xml
<fetch>
  <entity name="account">
    <attribute name="name" />
    <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="inner" alias="c">
      <attribute name="fullname" />
    </link-entity>
  </entity>
</fetch>
```

| name | c.fullname |
| :-- | :-- |
| Contoso | Ana Silva |
| Contoso | Ben Okafor |
| Fabrikam | Chloe Martin |

Northwind is gone, because it has no contact to match. Contoso is there twice, because a join returns one row for each matching pair.

If you leave `link-type` out, you get the same result: [the default is `inner`](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/join-tables). So if records are missing from your result, look for a link without a type.

## Outer join: keep the rows without a match

Change `inner` to `outer` in the same query, and Northwind comes back:

| name | c.fullname |
| :-- | :-- |
| Contoso | Ana Silva |
| Contoso | Ben Okafor |
| Fabrikam | Chloe Martin |
| Northwind | (empty) |

This is a [left outer join](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/join-tables). It keeps every row of the parent table and leaves the linked columns empty when nothing matches. It does not work the other way round: David Kim is still missing, because the query starts from accounts. To see this contact, start from `contact`, as in the example above.

## Find accounts without contacts

Look at the last table again. The account without contacts is the row where the contact is empty. So the query at the top of this article adds one condition to the outer join:

```xml
<filter>
  <condition entityname="c" attribute="contactid" operator="null" />
</filter>
```

| name | c.fullname |
| :-- | :-- |
| Northwind | (empty) |

- The filter sits directly under `entity`, next to the link, so it [runs after the join](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/filter-rows).
- `entityname="c"` says that the column belongs to the linked table. It uses the alias of the link.
- `contactid` is the key of the contact. Every contact has one, so it is empty only when there is no contact at all.

![Query tree with an outer link to contact and the condition c.contactid null in the main filter. The result has one row, Northwind](./fetchxml-joins/accounts-without-contacts.webp)
*The same query in Power Explorer. The condition is outside the link to contact. Dataverse also returns the key of the account, although the query does not ask for it. The data is made up.*

## Common mistake: the null condition inside the link

This query looks almost the same, but it returns every account:

```xml
<fetch>
  <entity name="account">
    <attribute name="name" />
    <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="outer" alias="c">
      <attribute name="fullname" />
      <filter>
        <condition attribute="contactid" operator="null" />
      </filter>
    </link-entity>
  </entity>
</fetch>
```

| name | c.fullname |
| :-- | :-- |
| Contoso | (empty) |
| Fabrikam | (empty) |
| Northwind | (empty) |

A filter inside the link is [applied with the join](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/filter-rows). It decides which contacts may match, not which accounts you get. No contact has an empty key, so no contact matches. The outer join then keeps all the accounts.

If you ask for accounts without contacts and get all of them, check where the condition is.

## The shorter way: not any

If you don't need columns of the related table, put the link inside a filter and use `not any`:

```xml
<fetch>
  <entity name="account">
    <attribute name="name" />
    <filter>
      <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="not any" />
    </filter>
  </entity>
</fetch>
```

| name |
| :-- |
| Northwind |

There is no null condition to put in the wrong place. The opposite, `any`, returns the accounts that have at least one contact: Contoso and Fabrikam. Each comes back once, even though Contoso has two contacts, because these link types [return the parent row at most once](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/filter-rows). They don't return columns of the linked table.

You can compare the six queries on the same two tables here:

<!-- join-example -->

## Accounts without active contacts

Often the question is narrower: which accounts have no *active* contact? Then a condition inside the link is exactly what you need, because it limits which contacts count:

```xml
<fetch>
  <entity name="account">
    <attribute name="name" />
    <filter>
      <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="not any">
        <filter>
          <condition attribute="statecode" operator="eq" value="0" />
        </filter>
      </link-entity>
    </filter>
  </entity>
</fetch>
```

Suppose Chloe Martin is inactive. The result is now:

| name |
| :-- |
| Fabrikam |
| Northwind |

With an outer join, use both places: `statecode` equal to 0 inside the link, and `contactid` null in the main filter.

## Many-to-many: two links

In a many-to-many relationship, a third table holds the pairs. You need one link to that table and a second link inside the first. For example, users and their teams go through `teammembership`:

```xml
<fetch>
  <entity name="systemuser">
    <attribute name="fullname" />
    <link-entity name="teammembership" from="systemuserid" to="systemuserid" intersect="true">
      <link-entity name="team" from="teamid" to="teamid" alias="t">
        <attribute name="name" />
      </link-entity>
    </link-entity>
  </entity>
</fetch>
```

Suppose Maria Lopez is in the Sales and Support teams, and Tom Becker was never added to a team:

| fullname | t.name |
| :-- | :-- |
| Maria Lopez | Adventure Works |
| Maria Lopez | Sales |
| Maria Lopez | Support |
| Tom Becker | Adventure Works |

Tom Becker still has a row, because Dataverse [adds every user to the default team](https://learn.microsoft.com/en-us/power-platform/admin/wp-security-cds) of their business unit. In this example, the default team is called Adventure Works.

Microsoft Learn has [more about many-to-many links](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/join-tables).

## Which one to use

| You want | Use |
| :-- | :-- |
| Records together with their related records | `inner` |
| All records, with related ones where they exist | `outer` |
| Records without related records | `not any` in a filter, or `outer` and a null condition in the main filter |
| Records that have related ones, each once | `any` in a filter |

A query can have [up to 15 links](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/join-tables). None of the queries here sets an order, so your rows may come in a different one. Add an `order` element if it matters.

To try these queries on your own data, you can use [Power Explorer](https://www.powerexplorer.net/), a free FetchXML query builder that runs in a Chrome or Edge tab. Paste the XML, press Parse to see it as a tree, then press Execute to see the rows. It only reads your data.
