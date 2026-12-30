---
title: "How to run a FetchXML query in your browser"
description: "Two ways to run FetchXML against Dataverse from a browser tab: a Web API address or a query builder extension. Plus the characters that give wrong rows."
date: 2026-12-30
image: ./run-fetchxml-in-browser/result.webp
imageAlt: "A FetchXML query as a tree on the left and its rows in a table on the right, in a light theme"
---

You can run FetchXML from a browser in two ways:

- **Paste a Web API address into the address bar.** Nothing to install. Good for a short query and a quick look at the JSON.
- **Use an extension with a query builder.** Better when you still have to write the query, or want to read the rows in a table.

Both use your own Dataverse account, so you see only the records you have access to.

## Way 1: the address bar

The Dataverse Web API takes FetchXML in the address, in a parameter named `fetchXml`. Microsoft describes it in [Retrieve data using FetchXML](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/retrieve-data).

1. Find the address of your environment. In [Power Apps](https://make.powerapps.com), pick the environment, then choose **Settings > Developer resources** and copy the **Web API endpoint**.
2. Add a slash, the set name of the table, and `?fetchXml=`.
3. Add the query, written on one line.

```text
https://yourorg.api.crm.dynamics.com/api/data/v9.2/accounts?fetchXml=<fetch top="5"><entity name="account"><attribute name="name"/><attribute name="createdon"/><order attribute="createdon" descending="true"/></entity></fetch>
```

Open the address in the browser where you use Power Apps, and sign in if it asks. The rows come back as JSON:

```json
{
  "value": [
    {
      "accountid": "1c6ef362-5e12-4c6e-8f10-000000000000",
      "name": "Harbor Lane Foods",
      "createdon": "2026-12-22T09:14:00Z"
    }
  ]
}
```

The data here is made up, and the lines that start with `@odata` are left out.

### The set name is not the table name

The address needs the set name, usually the plural: `accounts`, not `account`. The `entity` element inside the query keeps the table name. This is what we got when they did not fit:

| Mistake | Answer |
| :-- | :-- |
| `/account?fetchXml=...` | 404, `Resource not found for the segment 'account'` |
| `/contacts?fetchXml=...` with a query for `account` | 400, `Could not find a property named 'name' on type 'Microsoft.Dynamics.CRM.contact'` |

### Four characters that break the query

A browser encodes spaces, quotes and angle brackets for you. It leaves `%`, `&`, `#` and `+` alone, because they have a meaning in an address. Write them like this inside your query:

| In the query | In the address | If you forget |
| :-- | :-- | :-- |
| `%` | `%25` | Can return the wrong rows, with no error |
| `&amp;` | `%26amp;` | 400, only some query options are supported |
| `#` | `%23` | 400, `Invalid XML` |
| `+` | `%2B` | Read as a space |

The first line is the dangerous one, because `%` is the wildcard of the `like` operator. When the two characters after it are digits or letters from `a` to `f`, all three are read as one encoded character. We ran this condition on a test table with 155 rows:

```xml
<condition attribute="fullname" operator="like" value="%ad%" />
```

| Written in the address as | Rows |
| :-- | :-- |
| `%ad%` | 155, the whole table |
| `%25ad%25` | 6, the right answer |

With `%mic%` both ways gave the same 7 rows, because `mi` is not a pair of such characters. So a query can work with one search word and fail with the next.

To encode a whole query at once, run it through [`encodeURIComponent`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent) in the browser console:

```js
encodeURIComponent(`<fetch top="5"> ... </fetch>`)
```

### What else to know

- **Empty columns are missing.** A column without a value is not in the JSON at all. It does not mean that the query is wrong.
- **Very long queries do not fit.** Microsoft limits the address to [32,768 characters](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/retrieve-data).
- **The address stays in your browser history,** together with the values in your filters.

## Way 2: an extension with a query builder

Power Explorer is a free extension for Chrome and Edge, made by the developer of this site. It opens in a full browser tab, does the encoding for you and shows the rows in a table. It only reads data: it cannot change or delete records.

### What you need

- Chrome or Edge on a computer.
- An account with access to a Dataverse environment whose address ends in `.dynamics.com`. On-premises servers are not supported.
- In some companies, an administrator who allows the extension or [approves the sign-in](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/user-admin-consent-overview).

### From the install to the first rows

1. Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/power-explorer/bobfgihhkncpamjefmmncmmafopemgch). If Edge asks to allow extensions from other stores, click **Allow**.
2. Click the Power Explorer icon in the toolbar. It may be under the puzzle piece.
3. Click **Sign in**. A Microsoft sign-in window opens.
4. Under **Pick an environment**, choose one from the list. If yours is not there, use **Connect by URL**.
5. Paste the query below into the **Xml** tab and click **Parse**. The tree on the left now shows the query.
6. Click **Execute** and open the **Result** tab.

```xml
<fetch top="50">
  <entity name="contact">
    <order attribute="createdon" descending="true" />
    <attribute name="fullname" />
    <attribute name="emailaddress1" />
    <link-entity name="account" from="accountid" to="parentcustomerid" link-type="outer" alias="company">
      <attribute name="name" />
    </link-entity>
    <filter type="and">
      <condition attribute="statecode" operator="eq" value="0" />
    </filter>
  </entity>
</fetch>
```

It asks for active contacts with the name of their company, newest first.

![The query as a tree on the left and as XML on the right](./run-fetchxml-in-browser/query.webp)
*Step 5: the tree and the XML are the same query.*

![Eight contacts in a table with their email and company name](./run-fetchxml-in-browser/result.webp)
*Step 6: the rows. Ines Maes has no company and is still in the list, because the link is `outer`. The data is made up.*

You do not have to start from XML. Select a row in the tree and use the buttons under it, such as **Attribute**, **Filter** or **Link**, to add the next part. When the query is ready, **Copy XML** takes it to your flow, report or code.

### What it does not do

- It does not change records or save views in Dataverse.
- It loads a large result page by page, when you click **Load more**.
- It does not run in Firefox or Safari. On a Mac, see [what works for FetchXML on macOS](/blog/fetchxml-on-mac/).

## Which one to use

Use the address bar when the query is ready and short. Use a builder when you are still looking for the right joins and filters, or when the query has a `like` in it.
