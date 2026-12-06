# Tiles

Fork-owned support for embedding [DASL web tiles](https://dasl.ing/) in posts.

A tile is a self-contained bundle of web content published as an
`ing.dasl.masl` record (its MASL manifest), with every resource a blob on the
author's PDS. The loader runs it in an iframe on a throwaway origin served by
a tile loading server, with a service worker answering every request from the
tile's own resources and a CSP that keeps the tile from reaching anything else.

## What a tile post is

A tile post is an ordinary `app.bsky.embed.external` link card, so every client
shows something sensible, plus a pointer:

- `external.uri` leads to the post itself in the app (`/profile/<did>/post/<rkey>`),
  which is why `post()` mints the record key before it resolves the embed. The
  poster is named by DID, not by handle: the link is stored for good, and a
  handle can change. With a tiles host configured (`EXPO_PUBLIC_TILES_BLOB_URL`)
  it is that path on the tiles host, which redirects to the app (`tileCardLink`
  in `links.ts`), so that an app without tile support, which would open a link
  to its own host as one of its screens, does not open the very post the card
  sits in; a link to another host goes to the browser. A build with no tiles
  host links to the post directly.
- `external.title` / `description` come from the manifest's `name` / `description`.
- `external.thumb` is the manifest's first screenshot with a translucent play
  button drawn over it (`thumb.web.ts`), so the card reads as playable anywhere.
- `external.tile` is `{uri, cid}`: the strongRef of the tile record
  (`record.ts`, `TileExternal`). Lexicon objects admit unknown fields, so the PDS
  keeps it; the appview's `#viewExternal` does not carry it, so renderers read it
  from `PostView.record`. The `uri` names the tile's repo by DID. A pointer
  that names it by handle is not acted on, and its card stays a plain link
  card: see "Who may post, and whose tiles run".

In another client the card leads to the post in the app, in a browser, where
the tile plays. In the app,
`TileEmbed` renders the card and, when clicked, swaps the screenshot for the
running tile instead of following the link.

## Pieces

| File | Role |
| --- | --- |
| `detect.ts` | `at://<repo>/ing.dasl.masl/<rkey>` parsing and scanning |
| `record.ts` | `TileRef` / `TileExternal`, reading the pointer off a post record |
| `manifest.ts` | manifest helpers: resource CIDs, blob URLs, the screenshot |
| `resolve.ts` | reads the tile record from the author's PDS (handle or any DID), and hands back a pointer by DID |
| `pds.ts` | the PDS of a DID, from its DID document, remembered for a few minutes: the lists read dozens of records at once |
| `play.ts` | the checks before a play, and what a tile embed does around its tile (`useTilePlay`), shared by web and native |
| `icon.ts` | SVG icons: fetched and shown as an image from a `data:` URI |
| `inset.ts` | native: where an embed sits in its post, so that a running tile can spread across it |
| `catalogue.ts` | the tiles that have been posted: search, the trending tiles and how they are ordered, and the check on a category's tiles |
| `curation.ts` | the categories of the Minis tab, picked by hand, and what Trending leaves out: the admin repo's `social.mu.tiles.curation` record, or `curation.default.json` |
| `recent.ts` | when each tile was last opened on this device, which orders the installed ones |
| `components/TileCatalogue.tsx` | the lists of the Minis tab: search results, and the cards of Trending and of a category |
| `components/TileActions.tsx` | the row of labelled buttons: install or uninstall, post, copy link |
| `thumb(.web).ts` | the card thumbnail; the web build composites the play button |
| `permissions.ts` | whether a tile's author is verified, which is what lets a tile autoplay |
| `warning.tsx` | the prompt before a device's first tile plays, and the flag that remembers the answer |
| `availability.ts` | whether this build has tiles at all: off on native unless `EXPO_PUBLIC_ENABLE_TILES_NATIVE=true` |
| `policy.ts` | the switch that pauses every tile: a `social.mu.tiles.policy` record in the repo named by `EXPO_PUBLIC_TILES_POLICY_REPO`, read at play time |
| `author.ts` | the author of a tile (the repo in its URI), the trust check, and the hook the card footer uses |
| `attach.ts` | attaching a tile to a post draft, with the author check; used by the paste path and the toolbar button |
| `mothership(.web).ts` | the page's one `TileMothership`, with a loader that resolves the PDS itself |
| `sizing.ts` | the rendered height for a manifest's `sizing` and a card width, shared by web and native |
| `host.ts` | the URL of the hosted page the native player loads (`@dasl/tile-host`) |
| `components/TileCard.tsx` | the card, shared by the feed embed and the composer preview |
| `components/AddTileButton.tsx` | the composer toolbar button and its dialog, which asks for a tile's at-URI |
| `components/TileAuthor.tsx` | the footer line: the author's avatar, name, check and handle |
| `components/TileEmbed/` | web: card that runs the tile in the page; native: card that runs it in a WebView |
| `components/TilePlayer.tsx` | native: the WebView on the hosted page, and the message bridge |
| `components/TileFrame(.web).tsx` | web: a loaded tile's frame in the page, with the size and link protocols; shared by the embed and the tile's own page |
| `installs.ts` | the install records of the signed-in account, installing and uninstalling, and the cached read of a tile's record |
| `actions.ts` | the install toggle with its toasts, and "post this tile" (the composer with the tile attached) |
| `links.ts` | the path of the page a tile runs on by itself |
| `components/TileInstallButton.tsx` | the install button in a tile post's controls |
| `components/TileIcon.tsx` | a tile's icon, from its manifest |
| `components/TileInfoDialog.tsx` | the sheet about a tile, which a tile in a list opens: screenshot, description, size, author, a button to open it, and `TileActions` |
| `components/TileRunner/` | a tile running outside a post; web runs the loader, native the WebView |
| `screens/AppsScreen.tsx` | the Minis tab: search, the category chips, the installed tiles, Trending and the categories |
| `screens/TileAppScreen.tsx` | the page a tile runs on by itself |

Touchpoints in upstream code, each marked `EUROSKY`:

- `lib/api/resolve.ts`: a tile at-URI resolves to an external card with `tile` set.
- `lib/api/index.ts`: the rkey is minted before the embed resolves; a tile card
  gets the post URL and the pointer.
- `components/Post/Embed/index.tsx`: the `link` case checks the post record for a
  pointer before the custom embed handlers, and tells the embed whether it may
  spread to the post's edges (not in a quote or a DM) and whether to autoplay
  (the post is shown on its own, as a thread's anchor, rather than in a feed).
- `view/com/composer/text-input/TextInput.web.tsx` and `TextInput.tsx`: a tile
  at-URI pasted (web) or appearing in the text (native) attaches it, since facet
  detection never sees at-URIs; a paste that is only the URI stays out of the text.
- `app.config.js`: the host page's domain in `WKAppBoundDomains` (below).
- `view/com/composer/Composer.tsx`: a pasted tile is attached (`attach.ts`)
  unless tiles are paused. The footer toolbar has the add-tile button next to the GIF
  one, disabled while the post carries a link card or media (one tile per
  post, and the pipeline prefers media to a card) and back once it is removed.
- `view/com/composer/ExternalEmbed.tsx`: a tile link previews as its card.
- `components/PostControls/index.tsx`: the install button, before the bookmark.
- `Navigation.tsx`, `routes.ts`, `lib/routes/types.ts`: the `Apps` and
  `TileApp` screens. `view/shell/desktop/LeftNav.tsx` and
  `view/shell/Drawer.tsx`: the Apps item, under News.
  `analytics/metrics/types.ts`: `apps` among the nav items.
- `bskyweb/cmd/bskyweb/server.go`: the two paths, so the web server answers
  them with the app.

## Who may post, and whose tiles run

Anyone may post, repost, quote or install a tile, and a tile by anyone plays
when it is clicked. What a click does depends on the device: the first one
shows a prompt (`warning.tsx`) saying that a tile is code its author wrote,
that it is sandboxed away from the app and the account, and that depending on
the browser it may still see the viewer's IP address (WebRTC cannot be closed
outside Chromium) and can show anything inside the post. The answer is kept
in device storage (`tileWarningAcknowledged`), and the prompt does not return.
The tile's own page (`TileApp`) shows the same text with a button instead.

Autoplay, which a post shown on its own does with no click, is held to more:
it needs that answer, and a *verified* author, the account whose repo holds
the `ing.dasl.masl` record: verified or a trusted verifier by the viewer's own
verification settings (`permissions.ts`), that is the appview's verification
and, when the viewer has deer verification on, their chosen verifiers
(`state/queries/deer-verification.ts`). Any other tile waits for a click. The
card footer names the author, with the check when they are verified and a link
to their profile, and says so when they are not. The lists of the Minis tab
(trending, search, the curated categories) only hold minis by verified authors
(`fetchTileAuthorVerdict`), and an author whose verification cannot be read
leaves a list to try again rather than dropping out of it.

The author is always a DID, and the tile is loaded by that same DID. A pointer
that names the tile's repo by handle is refused outright (`tileUriDid` in
`detect.ts`): the handle would be resolved once to check the author and again
to load the tile, and whoever answers for the name could tell the first
lookup a verified account's DID and the second their own. A handle typed into
the composer or in the address of a tile's page is resolved once, in
`fetchTileRecord`, and everything after goes by the DID that came back.

## Installing, and the Apps tab

A tile can be installed, which keeps it at hand outside the post it came in.
It is the tile that is installed, not the post: an install is a
`ing.dasl.install` record (`lexicons/ing/dasl/install.json`) in
the account's own repo, whose `subject` is the strongRef of the tile's
`ing.dasl.masl` record, repo by DID. Uninstalling deletes it. The record is
under `ing.dasl`, beside the tile's own, and not under mu's names, because it
is meant to be shared: any client that installs tiles can read and write the
same list. It is proposed as a DASL spec, Installing Tiles, on the `install`
branch of dasl.ing; the schema here is that proposal's, and it is not
published at dasl.ing until the branch is merged. `installs.ts`
lists the account's records once for the whole app and edits that list in
place, so every button agrees.

An install record is public, like everything in a repo: anyone can list the
tiles an account has installed. The toast that confirms an install says so,
and so does the Apps tab.

- **On a post.** A post that carries a tile has one more control, before the
  bookmark (`TileInstallButton`): the Apps mark with a plus where its last
  square would be, and the whole mark, filled, in the brand colour once the
  tile is installed, on every post of that tile. Pressing it again
  uninstalls.
- **The Minis tab** (`/apps`, under News in the left nav and the drawer; the
  route and the code still say Apps and tiles, the screen says Minis and
  minis throughout). From the top: a search field; the categories as a row
  of chips; the installed tiles; Trending; then the first two rows of each
  category, with a button that leads to the rest. Choosing a chip shows
  that category whole and nothing else.
- **A tile in a list** is a card: its screenshot (or, when it has none, its
  icon on the colour its manifest gives), then the icon, the name, the
  author with the check, two lines of its description, and an Install
  button or, once installed, the word. Two cards to a row on a phone and
  three where there is room. A card opens the tile's info sheet
  (`TileInfoDialog`), not the tile: the sheet has the screenshot, the whole
  description, how much there is to download, the author, a button to open
  the tile, and the row every tile gets (`TileActions`): install or
  uninstall, post, and copy link. So a tap that only meant to look fetches
  nothing, and an 18 MB tile says so first.
- **The installed tiles** are a compact list, the same two or three to a
  row: icon, name (the manifest's `short_name` when it has one) and the
  author's handle. A row opens the tile on its own page; the info button at
  its end opens the sheet. They are ordered by when each was last used on
  this device, an install counting as a use (`recent.ts`, in device storage:
  what someone opens is not put in their public repo). The icon is the
  biggest one the manifest's `icons` declares (`tileIcon`), or the author's
  avatar in the same shape when it declares none or the one it declares
  cannot be shown. An SVG icon is fetched and shown as an image from a
  `data:` URI of its bytes (`icon.ts`): an image element only draws an SVG
  served as `image/svg+xml`, and blobs often are not; and an SVG drawn as an
  image runs no script and loads nothing. A tile whose record is gone shows
  as unavailable and can still be uninstalled from its sheet.
- **Search** finds every tile by a verified author that has been posted. It
  is worked out from posts and nothing else (`catalogue.ts`). A tile post's
  card links through the tiles host, so the app view's post search, asked
  for the posts that link to that host, answers with the tile posts there
  are, the best-faring and the latest, a few hundred at most. Each carries
  the pointer to its tile, the name and description on its card, and its
  counts. A search matches what is typed against each tile's name,
  description and what its posts say, and adds what the app view's own
  search of tile posts finds for the same words; its results take the place
  of the rest of the tab. Posts made before cards linked through the tiles
  host are not found this way, and a build with no tiles host has neither
  search nor Trending.
- **App views name the host differently.** Bluesky's takes the search's
  `domain` parameter with any words, `*` included. Eurosky's ignores the
  parameter when the words are `*` and answers with posts of every kind,
  but honours `domain:<host>` among the words. `fetchTilePosts` asks the
  form that worked last for that app view and, when the first page of the
  answer has posts but no tile among them, the other one; an empty answer
  is also asked the other way when every tile post was asked for, or while
  it is not known which form the app view takes. So moving to another app
  view does not empty the tab without an error.
- **Trending** is narrower than search on purpose. It is the dozen tiles
  doing best right now among those that may be listed (`tileIsListable`):
  a tile needs an icon of its own, and must not be one the curation hides,
  by its address, by words in its name or description, or by a category in
  its manifest (articles and test pieces, in the curation the build
  carries). The best-placed are checked in order, and only until there are
  a dozen. A tile's place is the sum over its posts of the last seven days
  of the square root of each post's likes, reposts, quotes and replies,
  halved for every three days since the post (`postHeat`). The root lets a
  tile that several people posted to some notice pass one that a single
  post made popular; the halving lets this week's pass last week's.
- **The categories** are lists picked by hand, since "worth keeping" is a
  judgement: `curation.ts` reads them from a `social.mu.tiles.curation`
  record (`lexicons/social/mu/tiles/curation.json`) in the brand's admin
  repo, the one that holds the tiles policy, so they change without a
  release (`services/tiles/curation.mjs` checks a file and writes it). With
  no record, or none that can be read, the tab goes by
  `curation.default.json`; so it does by a record with no usable category
  in it, which is taken for one gone wrong and not for an empty tab. What is
  read is held to the lexicon's limits, as no PDS checks the record against
  its schema. A category's tiles are still checked each time
  (`fetchTileCategory`): by a verified author, with a record that can be
  read, and listable, so a tile that is deleted or whose author loses the
  verification drops out by itself. Under "All" only as many are checked as
  the first rows show, and one more, which says whether there is a rest to
  ask for; the whole category is checked when it is opened. The app
  translates the category ids it
  knows (`games`, `entertainment`, `music-art`, `tools`, `learn`) and shows any other
  by the name its record gives it.
- **What loads when.** Nothing on the tab waits for more than it needs.
  The installed tiles and a search do not wait for the curation; the tile
  posts are asked for as the tab opens, and Trending is worked out from
  them once the curation is read. A search shows what the posts already
  held and what the app view's search adds as each arrives. A list that
  could not be checked at all (offline, a rate limit, an app view or a PDS
  that is down) is an error with a button to try again, and is not
  remembered as an empty list; a tile that is really gone (its record
  deleted, its account removed from its PDS or from the directory) just
  drops out. Where some of a list could
  be checked and some not, what could be is shown.
- **A tile's own page** (`/<author handle or DID>/app/<rkey>`, the `TileApp`
  route) runs the tile with no post around it, laid out like one all the same:
  its author above it, and under it `TileActions` and the tile's
  description. Its address is the link "Copy link" hands out, on the app's
  public host, where the page plays for anyone, signed in or not. The page
  works for any tile,
  installed or not, and applies the rules of a post's embed: nothing runs
  while tiles are paused or before this device has been told what a tile is
  (`warning.tsx`). The tile takes the column's width and the height its
  manifest and its size requests come to, up to the viewport less
  `TILE_APP_CHROME`, which is less than a post leaves.
- **Posting** an installed tile opens the composer with the tile attached as
  its card (`usePostTile`), as pasting its address does.

The route is the last in `routes.ts`, so that every other path, each of
which starts with a word of its own, is matched first; `links.test.ts` holds
that. The Apps icon is Phosphor's `squares-four`, kept under
`assets/icons/tmp/ui/` so that it changes no native font: move the two
sources to `assets/icons/ui/` and regenerate before a native release
(`scripts/icons/README.md`).

## Pausing every tile

In a native build without `EXPO_PUBLIC_ENABLE_TILES_NATIVE` (see "Native")
the record is never read and tiles are off.

`social.mu.tiles.policy` (`lexicons/social/mu/tiles/policy.json`) is a
singleton record, rkey `self`, in the repo named by
`EXPO_PUBLIC_TILES_POLICY_REPO`, so whoever runs a build can stop tiles
without releasing it. `policy.ts` reads it with a one-minute refetch while any
tile embed is mounted, and every gate asks it first: a card shows a pause icon
and the record's `message` instead of offering to play, autoplay stays off, a
tile running when the switch flips comes down, and the composer and the post
pipeline refuse to attach one. No repo configured, or no record, means tiles
play. A record that cannot be read (the PDS is down, the device is offline)
leaves things as the device last knew them: it remembers a pause
(`tilesPaused` in device storage), so tiles it knew to be paused stay paused,
across restarts too, until the policy can be read again, and otherwise tiles
play. The switch can stop tiles and an outage cannot, but an outage does not
undo the switch either. A device that has never read the policy has nothing
to go by, and plays. Write the record to that repo with any client that can
put a record; open apps notice within a minute.

Both this switch and the verification of authors live in the app. The hosted
page the native apps load (`TILES_HOST_URL`) runs whatever tile its address
names, for anyone who has the address, paused or not: it is a page on the
tiles' own site, with nothing of the app in reach, but it is not gated.

## Playing

On the web a running tile is given the whole post: when the card is clicked,
the embed measures how far it sits in from the post's edges (the avatar column,
the padding) by the test ids upstream puts on feed items and thread posts, and
cancels that out with negative margins, so the frame runs flush from edge to
edge, without side borders or rounding. Where the author's avatar is beside the
card (a feed item whose text is short or missing), the tile also moves down by
what the avatar reaches below the card's top, so that it spreads under the
avatar and not over it. Nothing is measured in a quote or a DM,
where the tile keeps its card's width. iOS and Android do the same as the
web: there the post is found and measured from the embed's own view and the
views around it (`inset.ts`), with no test ids to go by: the post is the
nearest view around the embed that is wider than it and fills what it is in,
and an avatar is a square of an avatar's size beside the embed.

The height follows the manifest's `sizing` at the width the tile ends up with
(`sizing.ts`): the requested size scaled to the width but never shorter than
the height it asked for, the way the reference loader honours a declared
height as is; a wider column grows it in proportion; no sizing means 16:9.
As it runs, a tile can ask for another height over the size protocol
(https://dasl.ing/tp-size.html), and one whose manifest declares `sizing.fit`
follows its content without any script of its own. Whatever is asked for is
settled by the rules all tile contexts share (`resolveSize` in
`@dasl/tile-lexicon`): inside the range the manifest declares, then inside
mu's limits (`tileLimits` in `sizing.ts`), which win. On the web
the loader's `tileSize` passes requests on and tells the tile what it got; on
native the hosted page sends them up as `size` events and the WebView is
resized.

mu's limits are these. The width is nailed to the column: minimum and maximum
are both the column's width, so a tile can ask for another and will be told
the one it has. The height is at least `MIN_TILE_HEIGHT` and at most the
viewport's height less `TILE_POST_CHROME`, the room kept on screen for the
app's bars and the post's author line above the tile, so a running tile fits
on screen whole. The card's footer and the post's actions, under the tile, are
not counted: a tile that needs the height pushes them off the bottom of the
screen rather than run in a strip above them. For the same reason a thread
whose post is a tile has its "Write your reply" prompt in the thread, under
the post, on a phone: stuck over the bottom of the page, as it is for any
other post, it would sit on the tile. Native takes the safe areas off the viewport first, and sends the
limits down to the hosted page (its `limits` command), so a tile in the
WebView is answered with the same limits as one on the web. The limits follow
the window: rotating a phone or resizing a browser settles the tile again.
The frame fills a div whose height React owns, so a resize never remounts the
tile. A post shown on its own, as the anchor of its thread rather than as a
feed item, loads the tile on mount instead of waiting for a click; the card's
link is the plain post URL, so other clients lead there.

A tile navigates itself and nothing else. It cannot open a window, and the
frame it runs in is held in place by the dock: the page on the loading server
that the app frames, which in turn frames the tile's origin and lets it be
nowhere else. A link out of a tile is a request
(https://dasl.ing/tp-link.html), made when the user follows an ordinary link
in it or by the tile's script, and mu decides: the address goes into the link
warning dialog, the one shown for any link mu does not vouch for, and the user
opens it from there, in the browser the app uses for links. A request nobody
tapped for is dropped. On the web that is `tileLinks` in the embed; on native
the hosted page sends `link` events and nothing is ever opened in the
WebView.

A tile that could not be put in its frame is not left as whatever the browser
shows there. Firefox loads the frames of a page that was reloaded past its
cache (shift-reload) past service workers, and a tile is served to its frame
by one; the runtime gets round that, and if a frame still ends up without its
tile, twice, it hides the frame and says so (`frame`, the loader's `error`
event). `TileFrame.web.tsx` then shows a notice in the tile's place that
offers to reload the page, which is what brings the tile back.

## Loading server

`TILES_LOAD_DOMAIN` (`EXPO_PUBLIC_TILES_LOAD_DOMAIN`, default
`load.webtil.es`) is the `@dasl/tile-server` the loader frames tiles from:
DASL's public reference server, unless a build names one of its own. On
the web the tile's frame is credentialless, so that in Chromium its cookies
and storage are a jar of their own, apart from everything else's. The loader
in the app (`@dasl/tile-loader` from npm) stamps the tile policy on every
response the tile receives regardless of what the server does; the server-side
half (dead-end origins, the runtime CSP, a worker that survives being
restarted) depends on the server running a recent `@dasl/tile-server`.

## Blob CDN

Every resource of a tile is a blob on its author's PDS, and the web loader
fetches each one when the tile runs. With `TILES_BLOB_URL`
(`EXPO_PUBLIC_TILES_BLOB_URL`) set to a CDN that answers
`GET /blob/<did>/<cid>` by resolving the DID to its PDS and passing
`com.atproto.sync.getBlob` through, `tileBlobUrl` (`manifest.ts`) points those
fetches, and the card screenshot the composer composites, at it instead, so a
tile costs its author's PDS about one fetch per resource per edge location
rather than one per viewer. Unset, which is the default, everything is
fetched from the PDS.

The native path does not go through it: the hosted page (`@dasl/tile-host`)
runs the reference loader, which fetches from the PDS itself. Teaching the
page a blob base URL is a change to that package.

## Native

**A switch for native builds.** `EXPO_PUBLIC_ENABLE_TILES_NATIVE` (`availability.ts`)
is a build-time switch that every gate asks before the policy record: unless a
build sets it to `true`, iOS and Android never fetch, play or install a tile,
tile posts are plain link cards, the composer attaches none, and the Apps tab
and the tile routes are gone (Not Found). The web ignores this switch. Of the
problems that put the switch there, two are dealt with: the player takes
messages from the host page only, so a tile can no longer forge them, and a
tile that never loads or whose WebView process dies ends in a notice. Still
open: WebRTC on iOS, teardown and media handling in the player, and the store
rules for mini-apps.

The loader needs iframes and a service worker, which React Native has no
equivalent of, so iOS and Android run the tile in a WebView on a hosted page:
[`@dasl/tile-host`](https://tangled.org/robin.berjon.com/dasl-tiles/tree/main/tile-host),
`TILES_HOST_URL` (`EXPO_PUBLIC_TILES_HOST_URL`, default
`https://mu.webtil.es/.well-known/web-tiles/host/`, a page Eurosky serves;
set it to host your own). The page runs the same hardened loader against the
same loading server; `TilePlayer` only talks to it over the WebView message
bridge (manifest size, readiness, errors) and keeps anything but the page out
of the top frame, sending links a tile opens through `useOpenLink`. The
bridge can be reached from every frame in the WebView, a tile's own included,
so the player only takes messages sent from the host page's origin (each one
comes with its sender: the frame's URL on iOS, its origin on Android), and a
tile cannot pass for the page. If the page has not said the tile loaded
within 45 seconds, the player gives up and says the tile could not be
loaded.

Two things the native builds need:

- **iOS: App-Bound Domains.** WKWebView only provides service workers to
  app-bound domains, so `app.config.js` lists the host page's domain in
  `WKAppBoundDomains` (derived from the two env settings) and the player sets
  `limitsNavigationsToAppBoundDomains`. Changing the host or loading domain
  means a new native build. Up to ten domains fit.
- **WebRTC on iOS.** The loader spends Chromium's peer-connection budget before
  a tile loads, which covers Android's WebView. WebKit has no such cap, so on
  iOS, as in Safari, WebRTC egress from a tile stays open.
- **Cookies: the player is `incognito`.** The host page is the top page in
  the WebView, so cookies a tile sets on the tiles' site are first-party
  there, and the default store keeps them across launches. A tile could set
  a jar large enough that Bunny refuses every later request to the tiles'
  hosts (it answers a bare 400 from about 4 kB of cookies, before the script
  runs), the host page's own included: every tile in the app would then fail
  until the app's data is cleared. With `incognito`, iOS gives each tile's
  WebView a store of its own that is never written to disk, and Android
  removes the app's WebView cookies each time a tile's WebView starts (the
  other WebViews' too: embedded players, the sign-up captcha).

Neither native app could be built here (no Xcode, no Android SDK), so the native
path is typechecked and its pure parts tested, and the host page itself is
tested end to end in Chromium in its own package; it has not been run on a
device yet. Two assumptions to confirm on a device: that service workers work
in the WebView for subdomains of an app-bound domain, and that they still do
in the store of its own `incognito` gives the WebView on iOS (a tile that
never starts would say they do not).

## Limits

- Native posts a tile with its plain screenshot as the card image: the play
  button is composited with a canvas, which only the web build has.
- The native embed starts at the default height and adjusts when the host page
  reports the manifest's size, under the loading overlay.
- The rendered height is kept between `MIN_TILE_HEIGHT` and what the screen
  leaves once the bars and the author line are counted (`tileLimits`),
  whatever the manifest or the running tile asks for. `TILE_POST_CHROME` is one figure for
  every layout, not a measurement of the post.
- A running tile has a Close mini button at the right of the card's footer, which
  brings the card back.
- A running tile is also put away when its screen is left for another one in
  the app (another tab, such as Home to Notifications, or a screen opened over
  it): that screen stays mounted, and the tile would go on running in it,
  sound included (`focus.ts`). In a post the card comes back; on a tile's own
  page the tile starts again when the page is come back to. A browser tab or
  window that loses focus, or the app going to the background, stops nothing. The mothership keeps a reference to every frame it
  has started, and the loader has no teardown API yet.
