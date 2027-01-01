---
title: "Power Explorer 0.2.0: start from a view, finish with code"
description: "Open a Dataverse view as FetchXML, add columns in one go, load all the rows, and copy the query as C#, JavaScript, SQL or the fields of a cloud flow."
date: 2027-01-11
image: ./release-0-2-0/power-automate.webp
imageAlt: "A query for active accounts as a tree and as FetchXML, with the values for a Power Automate flow next to it"
---

Power Explorer is a free FetchXML query builder for Microsoft Dataverse. It runs in a Chrome or Edge tab, and there is an app for Windows and macOS. It only reads data.

Version 0.2.0 covers the steps before and after the query. You can start from a view that already exists, and take the result with you as rows, as code or as a link.

Here is one example from start to end: a view of active accounts shows the name and the city, and you need three more columns and a cloud flow that reads them.

## 1. Open a view

Choose **Open > Dataverse view…**, then pick a table. The list has your personal views and the system views. The one you choose opens as a query that you can change.

![The Open view window with personal and system views of the account table](./release-0-2-0/open-view.webp)
*Personal views come first, then the system views. The data in all pictures is made up.*

Your changes stay in Power Explorer. It never writes to Dataverse, so the view itself does not change.

## 2. Add many columns at once

Select the table in the tree and choose **Columns** in the form below it. Tick what you need and choose **Apply**. You can search by name or display name, or narrow the list to the columns that are required, on forms or in views.

![The column list of the account table with five columns ticked, three of them new](./release-0-2-0/columns.webp)
*Three columns to add. One Undo takes all of them back.*

The query now looks like this:

```xml
<fetch>
  <entity name="account">
    <order attribute="name" />
    <attribute name="name" />
    <attribute name="address1_city" />
    <attribute name="industrycode" />
    <attribute name="revenue" />
    <attribute name="primarycontactid" />
    <filter type="and">
      <condition attribute="statecode" operator="eq" value="0" />
    </filter>
  </entity>
</fetch>
```

## 3. Get all the rows, not only the first page

Dataverse returns [at most 5,000 rows at a time](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/page-results) from a standard table. **Load all** reads the other pages for you. It pauses after every 50,000 rows, because more rows can slow the app down, and you can stop it at any time. A query with `top` has no **Load all**: it returns only the number of rows you set.

Then work with the rows in the table:

- Type in **Filter rows** to keep the rows that contain a text. It searches the rows that are loaded.
- Move, resize or hide columns.
- Copy rows and paste them into Excel, or save them as a CSV file.

![Three of twelve accounts left by the filter "hamburg", with the Export menu open](./release-0-2-0/export.webp)
*With a filter on, Export takes only the matching rows.*

## 4. Copy the query as code

Choose **Code** to see the query in the form you need:

| You write | Choose |
| :-- | :-- |
| A plugin or other .NET code | C# FetchExpression or C# QueryExpression |
| A script | JavaScript, with the FetchXML as a string |
| A command in a terminal | Power Platform CLI |
| A web request | Web API URL |
| A cloud flow | Power Automate |
| An explanation for someone who knows SQL | SQL |

For our cloud flow, **Power Automate** gives the value of each field of the [List rows](https://learn.microsoft.com/en-us/power-automate/dataverse/list-rows) action. Copy them one by one.

![The query for active accounts with the values of Table name, Select columns, Filter rows and Sort By next to it](./release-0-2-0/power-automate.webp)
*The values follow the query. Change the query and they change too.*

Some queries do not fit a format. Then the panel says why, and names the part of the query. The SQL is for reading: it may not run on the Dataverse SQL endpoint as it is.

## 5. Save the query

Press `Ctrl+S` (`Cmd+S` on macOS) to save the query under a name, in a folder if you like. Find it later in **Open > Saved query…**. Saved queries stay on your device. To move them to another one, export them to a file and import it there.

## 6. Share it with a link

The link button above the XML creates a link to the query. The person who opens it can read and copy the XML in a browser, without installing anything.

Know this before you share:

- **Our server, powerexplorer.net, keeps the query, encrypted, for one day.** It is encrypted on your computer. The key is only in the link, in the part after `#`, which a browser does not send to the server.
- Anyone with the link can read the query, including the values in its filters. You cannot revoke it earlier.
- The rows are never part of the link. The address of your environment is added only if you tick it.

This is the only case when a query goes to our server. Queries you run and the rows they return travel between your computer and Microsoft. The [privacy page](/privacy/) has the details.

## Also new

- **Find a record by name** when a condition needs a lookup value, and Power Explorer fills in the id.
- **Metadata panel:** the type, length, choices and relationships of the selected table or column.
- **Copy and paste parts of a query** in the tree, also between tabs.
- **Display names in the tree**, if you prefer them to logical names. The XML does not change.
- **Shorter lists:** show only the tables and columns of one solution or publisher.
- **Your own default query** for new tabs.

## Get it

[Install the extension](https://chromewebstore.google.com/detail/power-explorer/bobfgihhkncpamjefmmncmmafopemgch) from the Chrome Web Store, also for Edge, or [download the app](/download/) for Windows or macOS.
