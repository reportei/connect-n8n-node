# @reportei/n8n-nodes-reportei-connect

This is an n8n community node. It lets you use [Reportei Connect](https://reportei.com/connect) in your n8n workflows.

Reportei Connect puts social networks, ad platforms, analytics tools, CRMs and e-commerce platforms behind one API. Your customers authorize their own accounts on a hosted screen, and you read their metrics and publish their posts.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/n8n-community-license/) workflow automation platform.

[Installation](#installation)
[Credentials](#credentials)
[How it works](#how-it-works)
[Operations](#operations)
[Trigger](#trigger)
[Example workflows](#example-workflows)
[Usage notes](#usage-notes)
[Compatibility](#compatibility)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation, and use the package name `@reportei/n8n-nodes-reportei-connect`.

While the package is not verified by n8n, a self-hosted n8n only installs it with the environment variable `N8N_UNVERIFIED_PACKAGES_ENABLED=true`.

## Credentials

You need a Reportei Connect account and its API key.

1. Create an account or sign in at [app.connect.reportei.com](https://app.connect.reportei.com).
2. Copy the API key of your account.
3. In n8n, create a **Reportei Connect API** credential and paste the key in **API Key**.
4. Save it. n8n checks the key by reading the settings of your account.

The API key gives access to the data of all your customers. Keep it only in the n8n credential, never in a node field or in an expression.

## How it works

```
your account  >  customer  >  connection link  >  integration  >  metrics and posts
```

| Term | What it is |
|---|---|
| Customer | Each client of yours. Each one has its own token. |
| Connection link | A temporary link where the customer authorizes their accounts. |
| Integration | One account the customer connected, such as an Instagram profile. |

### The customer token appears only once

**Customer: Create** returns the token in `api_token`, and no other operation returns it again. Store it in the next step of the workflow, in a place meant for secrets. Without it, you cannot create connection links, read metrics or publish for that customer, and you have to create the customer again.

In the other operations, map **Customer Token** with an expression from where you stored it. A token typed in the field is saved in the workflow and goes along when you export or share it. The token also appears in the saved data of the executions: if other people can open them, turn off the saving of executions in the workflow settings.

## Operations

### Customer

| Operation | What it does |
|---|---|
| Create | Creates a customer and returns their token, only this once. |
| Get | Returns a customer, without the token. |
| Get Many | Lists the customers, with a filter by name. |

### Connection Link

| Operation | What it does |
|---|---|
| Create | Returns the `session_link` to send to the customer. You choose how long it is valid (up to 24 hours), the platforms the customer can connect, how many accounts, the language, and the URL where the customer lands at the end. |

A new link for the same customer invalidates the previous one.

### Integration

| Operation | What it does |
|---|---|
| Get Many | Lists the accounts a customer connected, with filters by status and account name. Only the ones with status `active` return data. |

### Metric

| Operation | What it does |
|---|---|
| Get Data | Reads one or more metrics of an integration for a period, with an optional comparison period. |

Choose the **Platform** and then the **Metrics** from its catalog, with the recommended ones first. The output has one item per metric, with its `title`, `reference_key` and `result`. The shape of `result` depends on the `component` of the metric, such as a number or a table. A metric that could not be read has `result` empty and the reason in `error`, and the others come normally.

### Post

| Operation | What it does |
|---|---|
| Publish | Publishes a post now to Facebook, Google Business Profile, Instagram, LinkedIn, Pinterest, Threads, TikTok or YouTube. |
| Get | Returns a post and the state of its publishing. |

**Publish** answers before the post is live. Follow it with the trigger, on the events *Post Published*, *Post Partially Published* and *Post Failed*, or read it with **Get** until `status` is `published` or `failed`.

The media goes by URL: a public `https` address that the network can download.

Two options of the API are not in the node yet: text spoilers on Threads and translated titles on YouTube.

## Trigger

**Reportei Connect Trigger** starts the workflow when something happens in your account, for all your customers:

| Event | When |
|---|---|
| Session Authorization Started | A customer started to authorize a platform. |
| Session Account Connected | A customer connected an account. |
| Session Completed | A customer finished with a connection link. |
| Integration Status Updated | An integration changed status, for example to `expired`. |
| Integration Deleted | An integration was removed. |
| Post Published, Post Partially Published, Post Failed | A post finished publishing. |
| Metrics Completed, Metrics Failed | An asynchronous metrics request, made directly to the API, was answered. |

The node registers a webhook endpoint in your account when you activate the workflow, and removes it when you deactivate it. It checks the signature of every event and refuses the ones that did not come from Reportei Connect.

- **Up to 5 endpoints per account.** Each active workflow with the trigger uses one, and testing the trigger uses one more while it listens. When there is no room, the node says so and lists the ones in use. To save endpoints, use one trigger with several events and a Switch node on `type`.
- **A public `https` address is required.** On a self-hosted n8n, set `WEBHOOK_URL` to it.
- **The same event can arrive more than once.** When that matters, use the Remove Duplicates node on `id`.

## Example workflows

Download the file and use **Import from File** in n8n.

- [Connect a new customer](examples/connect-a-new-customer.json): creates a customer, stores the token and creates the connection link to send them.
- [Weekly Meta Ads metrics](examples/weekly-meta-ads-metrics.json): every Monday, finds the active Meta Ads accounts of a customer and reads the last 7 days.

In both, replace the step marked *Replace With Your Database* with the place where you keep your customers and their tokens.

To publish a post and know the result:

1. **Reportei Connect**, Post: Publish. Choose the network and the integration, and fill **External Reference** with the ID of the post in your system.
2. In another workflow, **Reportei Connect Trigger** with the events *Post Published* and *Post Failed*. The event brings the same reference in `data.object.external_reference`.

## Usage notes

- **No post goes out twice.** The API never publishes the same **External Reference** twice to the same account. The node also sends an idempotency key, so **Retry On Fail** is safe on Post: Publish. To control the key yourself, use **Idempotency Key**.
- **Do not use Retry On Fail on Customer: Create.** If the answer is lost on the way, the customer may already exist, and a retry creates another one.
- **Many items.** The node sends one request per item, all at once. If you reach the request limit of your plan, use **Batching** under **Request Options**.
- **Plan limits.** Trial and free accounts connect up to 2 accounts, read up to 62 days back and up to 15 metrics per request.
- **As an AI agent tool.** Customer: Create returns a secret, so do not give this operation to an agent.
- **Ads.** This version does not create or change ads.

## Compatibility

This node needs n8n 2.46.1 or later. It was tested with n8n 2.46.1 and 3.7.6.

## Resources

- [Reportei Connect documentation](https://developers.reportei.com/en/connect)
- [API specification](https://connect.reportei.com/openapi.json)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## Version history

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE.md)
