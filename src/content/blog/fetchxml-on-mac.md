---
title: "FetchXML on a Mac: how to write and run queries"
description: "What works on macOS for FetchXML and Dataverse: a browser extension, desktop apps and the Power Platform CLI. With install steps, and what macOS blocks."
date: 2026-12-30
image: ./fetchxml-on-mac/result.webp
imageAlt: "A FetchXML query for new accounts as a tree on the left and its rows on the right, in a dark theme"
---

You do not need Windows to work with FetchXML. XrmToolBox is [a Windows application](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/community-tools), but on a Mac you can use:

| What | Good for | Before the first query |
| :-- | :-- | :-- |
| A browser extension | Building a query and reading the rows | Install it in Chrome or Edge |
| A desktop app | The same, in its own window | Install it. macOS may block it at first |
| Power Platform CLI | Running a query you already have, scripts | Install .NET and the CLI |

If you are not sure, start with an extension: it is the shortest way to the first rows.

## A browser extension

Power Explorer is a free query builder for Chrome and Edge, made by the developer of this site. It only reads data. macOS does not block it, because the browser installs it.

1. Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/power-explorer/bobfgihhkncpamjefmmncmmafopemgch). It does not run in Safari.
2. Click its icon in the toolbar, then **Sign in**.
3. Pick your environment from the list.
4. Paste the query below into the **Xml** tab and press `Cmd+Shift+Enter` to load it into the tree. You can also build it in the tree, without XML.
5. Press `Cmd+Enter` to run it, and open the **Result** tab.

```xml
<fetch top="50">
  <entity name="account">
    <order attribute="createdon" descending="true" />
    <attribute name="name" />
    <attribute name="createdon" />
    <filter type="and">
      <condition attribute="createdon" operator="last-x-days" value="30" />
    </filter>
  </entity>
</fetch>
```

![Six accounts in a table with the date they were created](./fetchxml-on-mac/result.webp)
*Accounts created in the last 30 days, newest first. The data is made up.*

[How to run a FetchXML query in your browser](/blog/run-fetchxml-in-browser/) has an example with a join, and a way that needs no extension at all.

## A desktop app

### Power Explorer for macOS

The same query builder is also an app, for macOS 13 or later. **It is not signed with an Apple developer certificate, so macOS blocks it the first time.** The extension has the same builder without this step. Take the app only if you want a separate window.

1. Open the [download page](/download/#mac) and choose **Apple silicon** or **Intel**. Apple menu > **About This Mac** shows which one you have.
2. Open the `.dmg` file and move Power Explorer to Applications.
3. Open the app. macOS blocks it: close the message.
4. Go to **System Settings > Privacy & Security**, click **Open Anyway** and confirm. Apple says that the button is there [for about an hour](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac) after you tried to open the app.

On the same page Apple warns that opening blocked apps is the most common way to infect a Mac. Do it only for an app you trust, downloaded from its own site. If that is not for you, or your company does not allow it, use the extension.

The app tells you about a new version, but on macOS you download and install it yourself.

### Power Platform ToolBox

[Power Platform ToolBox](https://www.powerplatformtoolbox.com/) is a free community app that runs on macOS and has its own set of tools. FetchXML Studio is one of them, and Microsoft lists it among the [community tools for Dataverse](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/community-tools). It is a good choice if you need more than queries. Its [quick start](https://docs.powerplatformtoolbox.com/quickstart) also says what to do if macOS shows a warning.

## Power Platform CLI

Microsoft's command line tool, `pac`, runs on macOS and can send a FetchXML query. It has no builder, so it fits a query that is ready.

1. Install [.NET](https://dotnet.microsoft.com/download). Microsoft [recommends version 10](https://learn.microsoft.com/en-us/power-platform/developer/howto/install-cli-net-tool).
2. Install the CLI, sign in, and run the query from a file:

```bash
dotnet tool install --global Microsoft.PowerApps.CLI.Tool
pac auth create --environment https://yourorg.crm.dynamics.com
pac env fetch --xmlFile query.xml
```

The options are in the [reference of `pac env`](https://learn.microsoft.com/en-us/power-platform/developer/cli/reference/env). A few other commands, such as `pac data`, [work only on Windows](https://learn.microsoft.com/en-us/power-platform/developer/cli/introduction).

## Limits of Power Explorer

- It reads data only. It does not change records or save views.
- The address of the environment has to end in `.dynamics.com`. On-premises servers are not supported.
- Your company may have to allow the extension or [approve the sign-in](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/user-admin-consent-overview).
