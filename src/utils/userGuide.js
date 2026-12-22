// Content of the User Guide (Help → User Guide), in the order of the sidebar.
//
// Each section: { id, group, roles, title, summary, page?, pageLabel?, content }
//   roles   — who sees it: 'admin', 'designer', 'client'
//   page    — sidebar page the "Open …" button goes to (admins only)
//   content — blocks: { heading?, body?, steps?: [..], list?: [{ term, desc }] }
//             or { tip: '…' } / { warn: '…' }; a block with roles: [...] shows
//             only to those roles (e.g. admin steps inside a shared section)
// Keep the wording plain and click-by-click. When a page changes, update its
// section here.

export const GUIDE_GROUPS = [
  { key: 'start',    label: 'Start here' },
  { key: 'home',     label: 'Home' },
  { key: 'sales',    label: 'Sales' },
  { key: 'estimate', label: 'Estimating' },
  { key: 'projects', label: 'Projects' },
  { key: 'comms',    label: 'Communication' },
  { key: 'help',     label: 'Tips & answers' },
];

const ADMIN = ['admin'];

export const GUIDE_SECTIONS = [
  // ── Start here ──────────────────────────────────────────────────────────────
  {
    id: 'welcome', group: 'start', roles: ['admin', 'designer', 'client'],
    title: 'Welcome — finding your way around',
    summary: 'What the app is, who uses it, and where things are.',
    content: [
      { roles: ['client', 'designer'], tip: 'Use the search box at the top of this guide to find a topic.' },
      { body: 'The Orozco Homes app runs each remodeling job from the first phone call to the final payment: clients, estimates, proposals, contracts, the schedule, subcontractors, progress updates, photos, selections, change orders, payments and messages. Each project has its own private space that its client can see.' },
      { heading: 'Who uses it', list: [
        { term: 'Admin (Orozco Homes)', desc: 'Sees and does everything: clients, estimates, proposals, contracts, schedule, subcontractors, updates and payments.' },
        { term: 'Designer', desc: 'Works in Selections: picks materials and finishes room by room and sends them to the client to approve.' },
        { term: 'Client', desc: 'Sees only their own project: progress, photos, selections to approve, documents to sign, change orders and messages. Clients sign in with their email and 4-digit project PIN, or with an email and password.' },
      ] },
      { roles: ADMIN, heading: 'The menu on the left (admin)', list: [
        { term: 'Home', desc: 'Dashboard — all your projects by stage, and what clients owe you.' },
        { term: 'Sales', desc: 'Clients, Questionnaires, Proposals, Contracts, Welcome Package — winning the job.' },
        { term: 'Estimating', desc: 'Remodel Estimates, New Home Estimates, Cost Catalog — pricing the job.' },
        { term: 'Projects', desc: 'Schedule, Subcontractors, Progress Updates, Photos, Selections, Change Orders, Payments — building the job.' },
        { term: 'Communication', desc: 'Messages and the Client Portal — talking with the client.' },
        { term: 'Help', desc: 'This guide.' },
      ] },
      { roles: ADMIN, tip: 'Use the search box at the top of this guide to find any topic, and “Print / save as PDF” to keep a paper copy.' },
    ],
  },
  {
    id: 'new-client', group: 'start', roles: ADMIN,
    title: 'New client, start to finish',
    summary: 'The order to do things in, so no step is missed.',
    content: [
      { steps: [
        'Add the client: Sales → Clients → “Add Client” (name, email, phone).',
        'Optional — before you meet: Sales → Questionnaires → “Send questionnaire” so the client tells you about the job.',
        'Create the project: Dashboard → “+ New Project” (or Clients → “Create New Project”). Pick the client, type a project title and type, then “Create Project”. Write down the 4-digit PIN it shows — the client uses it to sign in.',
        'Build the estimate: Estimating → Remodel Estimates. FIRST pick the project in the drop-down at the top, then the project type, then the size, finish level and lines. It saves by itself (“Saved” with the time).',
        'Save a version: click “Versions” → save one before sending, so you can always go back to what you quoted.',
        'Make the proposal: in the estimate click “Generate Proposal”. It opens Proposals already filled in with the client, scope, allowances and a price range — never your costs or margin. Check it, “Save Draft”, then “Send to Client”.',
        'The client reviews and signs the proposal in their portal. (Signed on paper instead? Upload the signed copy in Proposals.)',
        'Make the contract: in the estimate click “Generate Contract” (or open the signed proposal and click “Create Contract from this proposal”). Fill in anything listed under “Still to fill in”, “Save Draft”, then “Send to Client”.',
        'After the client signs, open the contract and “Countersign” (type your name). It is now fully signed and locked.',
        'Set up payments: Projects → Payments → pick the project → “Create payment schedule”. It reads the payments from the contract. Add due dates.',
        'Send the Welcome Package: Sales → Welcome Package → “Send to a client”.',
        'Line up subcontractors: in the estimate switch “View by” to “Subs & Materials”. For each trade pick who does it (“Performed by”), write the scope, then “Create agreement” → “Send for signature”.',
        'Put the work on the calendar: Projects → Schedule.',
        'During the job: post a Progress Update every week, add Photos, send Selections for approval, and use Change Orders for anything that changes the price.',
        'At the end: mark the last payments paid and move the project to “Completed” on the Dashboard.',
      ] },
      { warn: 'Always pick the project at the top of Remodel Estimates BEFORE you start typing. With “— No project (unsaved estimate) —” nothing is saved, and choosing a project afterward clears the screen.' },
    ],
  },

  // ── Home ────────────────────────────────────────────────────────────────────
  {
    id: 'dashboard', group: 'home', roles: ADMIN, page: 'home', pageLabel: 'Dashboard',
    title: 'Dashboard',
    summary: 'All projects by stage, follow-ups, and money owed to you.',
    content: [
      { body: 'The Dashboard is the first page you see. It lists every project grouped by stage, a “Follow up” list of clients to call, a “Warranty requests” card when clients report problems, and an “Owed to you” card with payments that are due or overdue.' },
      { heading: 'Project stages', list: [
        { term: 'Potential', desc: 'Not approved yet (you are estimating or waiting on the proposal).' },
        { term: 'Active', desc: 'Approved — work is happening.' },
        { term: 'On Hold', desc: 'Approved but paused.' },
        { term: 'Completed', desc: 'Finished. Hidden unless you click “Show completed”.' },
        { term: 'Lost', desc: 'The client decided not to work with us. Hidden unless you click “Show lost”.' },
      ] },
      { heading: 'Things you can do', steps: [
        'Change a project’s stage with the stage drop-down on its card.',
        'Choosing Lost asks why: pick a reason (another contractor, price / budget, timing, decided not to do it, other), add a note if you want, and click “Move to Lost”. Only you see the reason — it shows on the card under Lost.',
        'If a lost client comes back, change the stage back to Potential — the estimate and everything else are still there.',
        'Click “View →” on a project to open it — the other pages then show that project.',
        'Click “+ New Project” to create a project for a client.',
        'Check “Owed to you” for invoiced and overdue payments (overdue ones are red).',
      ] },
      { heading: 'Follow up', steps: [
        'An On Hold project shows in “Follow up” 60 days after it was put on hold; a Potential project 14 days after it became Potential — or after your last follow-up.',
        'Call, text or email the client — their phone and email are on the row (tap the phone number on a phone to call).',
        'Click “Followed up”, type what happened (only you see it) and pick the next follow-up date. Save — it leaves the list until that date.',
        'If they are ready to go ahead, change the project’s stage to Active. Active and Completed projects never show in Follow up.',
      ] },
      { tip: 'When nothing is due, a line under the title tells you the next follow-up and its date.' },
    ],
  },

  // ── Sales ───────────────────────────────────────────────────────────────────
  {
    id: 'clients', group: 'sales', roles: ADMIN, page: 'manage-clients', pageLabel: 'Clients',
    title: 'Clients and project PINs',
    summary: 'Add and edit clients; find and share each project’s PIN.',
    content: [
      { heading: 'Add a client', steps: [
        'Sales → Clients → “Add Client”.',
        'Type the full name, email address and phone number, then save.',
        'Click “Create New Project” to give the client a project (or use “+ New Project” on the Dashboard).',
      ] },
      { heading: 'Project PINs', body: 'Every project gets a 4-digit PIN. The client signs in with their email and that PIN.', list: [
        { term: 'See the PIN', desc: 'Under each client, next to each project. Click the eye to show or hide it.' },
        { term: 'Share', desc: 'Copies a ready-to-send message with the app address and PIN. Paste it into a text or email to the client.' },
      ] },
      { heading: 'Edit or delete', body: 'Click the pencil to edit a client’s details. Delete removes the client permanently — only do this for a client added by mistake.' },
      { tip: 'The PIN only opens that one project. Never send one client’s PIN to another client.' },
    ],
  },
  {
    id: 'create-project', group: 'sales', roles: ADMIN, page: 'create-project', pageLabel: 'Create New Project',
    title: 'Create a project',
    summary: 'Give a client a project and its PIN.',
    content: [
      { steps: [
        'Dashboard → “+ New Project” (or Clients → “Create New Project”).',
        'Pick the client from “Select a client…”.',
        'Type the project title, e.g. “Hudson — Home Refresher”.',
        'Pick the project type. Not in the list? Choose “+ Add a new project type…” and type it — it will be in the list next time.',
        'Click “Create Project”. The PIN is shown — copy it for the client.',
      ] },
      { tip: 'The project type here is a label for the project. The estimate has its own project types (see “Remodel Estimates — project types and templates”).' },
    ],
  },
  {
    id: 'questionnaires', group: 'sales', roles: ADMIN, page: 'questionnaires', pageLabel: 'Questionnaires',
    title: 'Questionnaires',
    summary: 'Learn about the job before the first meeting.',
    content: [
      { heading: 'Send one to a customer', steps: [
        'Sales → Questionnaires → “Send questionnaire”.',
        'Type the customer’s name (email and phone are optional) and click “Create link”.',
        'Click “Copy link” and text it, or “Email…” to email it. The link is private and works once.',
        'When they submit, their answers show up in the list marked “New”. Open it, read it, add notes, then “Mark as reviewed”.',
      ] },
      { heading: 'Other options', list: [
        { term: 'Questions', desc: 'Edit, add, remove or reorder questions, then “Save questions”. New questionnaires use them; ones already sent don’t change.' },
        { term: 'Website link', desc: 'One general link you can put on your website. Turn it on or off; anyone with it can fill out the questionnaire.' },
        { term: 'Entering answers yourself', desc: 'Took the answers over the phone? Open the questionnaire and type them in, then “Save answers”.' },
      ] },
    ],
  },
  {
    id: 'proposals', group: 'sales', roles: ADMIN, page: 'proposals', pageLabel: 'Proposals',
    title: 'Proposals',
    summary: 'What the client sees and signs before the contract.',
    content: [
      { body: 'A proposal shows the client the scope, allowances, timeline and an estimated price range. It never shows your costs or margin.' },
      { heading: 'Make and send a proposal', steps: [
        'Start from the estimate: Remodel Estimates → pick the project → “Generate Proposal”. The proposal opens already filled in.',
        'Check “Project (Client Portal)” at the top is the right project — the client sees the proposal in that project’s portal.',
        'Read every section. Add, move (↑ ↓) or remove sections as needed. Fix anything listed under “Still to fill in”.',
        'Click “Save Draft”. Then “Send to Client” — the client can review, accept and sign it in their portal.',
      ] },
      { heading: 'After sending', list: [
        { term: 'Changed it?', desc: 'Click “Save Changes”, then “Re-send to Client” — the new version replaces the one they see.' },
        { term: 'Withdraw', desc: 'Takes it back from the client’s portal and makes it a draft again.' },
        { term: 'Signed on paper', desc: 'Upload the signed copy. The proposal is marked accepted and locked.' },
        { term: 'Signed proposals', desc: 'Can’t be edited. To change one, copy it into a new draft.' },
      ] },
      { heading: 'Your default template', body: '“Save as my default template” keeps the sections, company details and retainer terms for all new proposals. “Reset to my default template” or “Reset to original template” puts them back.' },
    ],
  },
  {
    id: 'contracts', group: 'sales', roles: ADMIN, page: 'contracts', pageLabel: 'Contracts',
    title: 'Contracts',
    summary: 'The construction agreement the client signs and you countersign.',
    content: [
      { heading: 'Make and send a contract', steps: [
        'Start from the estimate (“Generate Contract”) or from a signed proposal (“Create Contract from this proposal”). The client and price are filled in.',
        'Check “Project (Client Portal)” is the right project.',
        'Fill in anything listed under “Still to fill in”, e.g. start date and payment amounts. The preview on the right updates as you type.',
        'Click “Save Draft”, then “Send to Client”. The client signs it in their portal.',
        'When it shows “Signed by the client”, open it, type your full name under “Countersign”, check the box, and click “Countersign”. It is now fully signed and locked.',
      ] },
      { heading: 'Good to know', list: [
        { term: 'Warranty', desc: 'Every contract includes the one-year workmanship warranty.' },
        { term: 'Changed after sending?', desc: '“Save Changes”, then “Re-send to Client”. Until you re-send, the client still sees the old version.' },
        { term: 'Signed on paper', desc: 'Upload the fully signed copy — it is marked fully signed and locked.' },
        { term: 'Need a new version of a signed contract', desc: '“Duplicate as new draft”. The signed one never changes.' },
        { term: 'Payments', desc: 'Once signed, go to Payments and click “Create payment schedule” — it reads the payments from this contract.' },
      ] },
    ],
  },
  {
    id: 'welcome-package', group: 'sales', roles: ADMIN, page: 'welcome-package', pageLabel: 'Welcome Package',
    title: 'Welcome Package',
    summary: 'The “what happens next” booklet for a new client.',
    content: [
      { heading: 'Send it to a client', steps: [
        'Sales → Welcome Package → “Send to a client”.',
        'Pick the client. Click “Copy link” and text it, or “Email…” to email it.',
        'Click “Open as client” to see exactly what they will see.',
      ] },
      { heading: 'Edit it', list: [
        { term: 'Cover & contact', desc: 'Title, subtitle, your contact name, title and license line.' },
        { term: 'Sections', desc: 'Edit text, add a section at the end, move sections up or down, or remove one. Wrap words in **double stars** for bold.' },
        { term: 'Photos of your work', desc: 'Click “+ Photos” at the bottom, open the new section and click “+ Add photos” (JPG, PNG or WEBP — several at once). Add a caption if you like, then use “Move up” to place the section where you want it, and Save. Photos are made smaller automatically.' },
        { term: 'Save', desc: 'Click Save — the link always shows your last saved version.' },
        { term: 'Original version', desc: 'Puts back the original text (click Save afterwards to keep it).' },
      ] },
      { tip: 'To print it, allow pop-ups for the app in your browser.' },
    ],
  },

  // ── Estimating ──────────────────────────────────────────────────────────────
  {
    id: 're-basics', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — the basics and saving',
    summary: 'Pick the project first; the buttons at the top.',
    content: [
      { body: 'Remodel Estimates prices a remodel line by line with 2026 Virginia Beach / Hampton Roads prices. It is your internal budget: it shows your costs and margin. The client only ever sees the proposal and contract made from it.' },
      { heading: 'Start an estimate', steps: [
        'Estimating → Remodel Estimates.',
        'At the top, pick the project from the drop-down. Do this first.',
        'Under Project Type pick the Category, then the Project (e.g. Bathrooms → Bathroom — Medium).',
        'Set the size and finish level, then adjust the lines (see the next sections).',
        'Watch for “Saved” and the time next to the project picker — your work saves by itself a second or two after each change.',
      ] },
      { heading: 'Buttons at the top', list: [
        { term: 'Reset overrides', desc: 'Puts every line you typed a price into back to the app’s price.' },
        { term: 'Materials List', desc: 'Internal list of materials to buy, by section. Don’t send it to clients.' },
        { term: 'Export Budget (Internal)', desc: 'Printable budget with costs and margin. Don’t send it to clients.' },
        { term: 'Generate Proposal', desc: 'Opens a proposal filled in with this client, the scope, allowances and a price range.' },
        { term: 'Generate Contract', desc: 'Opens a contract filled in with this client and the total price.' },
        { term: 'Versions', desc: 'Save a copy of the estimate as it is now, compare, and restore later (see “Versions”).' },
      ] },
      { warn: 'With “— No project (unsaved estimate) —” selected nothing is saved, and Generate Proposal / Contract are greyed out. Choosing a project later clears what you typed.' },
      { warn: 'Leaving the page within a second or two of your last change can lose that change. Wait for “Saved”.' },
    ],
  },
  {
    id: 're-types', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — project types and templates',
    summary: 'Built-in types, your own types, Blank, “Update” and “Apply my template”.',
    content: [
      { body: 'The project type decides which lines the estimate starts with. There are built-in types (bathrooms, kitchens, additions, porticos, garage and attic conversions, decks, flooring and more), and you can add your own.' },
      { heading: 'Add your own project type', steps: [
        'Click “Don’t see your project type? + Add a new project type” (or pick “+ Add a new project type…” in the Category or Project list).',
        'Type a name, e.g. “Home Refresher”.',
        'Pick a category, or “+ New category…” and type one.',
        'Choose “Start it from”: “This estimate as it is now” (keeps its lines and prices), “Blank” (no built-in lines — you add your own; best for mixed jobs like two powder rooms plus a bonus room), or a built-in type.',
        'Click “Add project type”. It is listed under its category for every future budget.',
      ] },
      { heading: 'The template buttons', list: [
        { term: 'Save as my template / Update my template / Update [your type]', desc: 'Saves the lines, names, prices, cost splits, allowances, margin and contingency on screen. New budgets of this type start from them. Size, actual costs, scopes and subcontractors stay with each job.' },
        { term: 'Apply my template', desc: 'Replaces what is on screen with your last saved template — like “undo my changes”. It asks first.' },
        { term: 'Delete template / Delete this project type', desc: 'New budgets go back to the built-in prices (or the type leaves the list). Budgets already made don’t change.' },
      ] },
      { tip: 'You can build a template with “No project” selected — just click “Update …” before you leave, because nothing else is saved without a project.' },
      { warn: 'Changing the project type of an estimate starts a new list of lines — your added, renamed and removed lines are cleared. It asks first; click Cancel to keep them.' },
    ],
  },
  {
    id: 're-lines', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — size, finish level and lines',
    summary: 'Change prices, add and remove lines, margin and contingency.',
    content: [
      { heading: 'Project Parameters', list: [
        { term: 'Size', desc: 'e.g. Bathroom Size in square feet. The built-in lines are priced from it.' },
        { term: 'Specification Level', desc: 'Standard (builder grade), Mid-Range or Custom/Luxury. Raises or lowers the built-in prices. Lines where you typed your own price don’t change.' },
        { term: 'Blank types', desc: 'Have no built-in lines, so there is no size or finish level to set.' },
      ] },
      { heading: 'Working with lines', list: [
        { term: 'Change a price', desc: 'Type a new amount in the line. It is highlighted as changed; the reset arrow puts the app’s price back.' },
        { term: 'Rename', desc: 'Click the line name and type.' },
        { term: 'Remove', desc: 'Click ✕. Removed lines are listed under the section — click “Restore” to bring one back.' },
        { term: 'Add a line', desc: '“+ Add line item to [section]”. Type a name and a lump sum, or choose “Per …” for quantity × unit cost. “From catalog…” fills it from your Cost Catalog.' },
      ] },
      { heading: 'Margins & Contingency (last section)', list: [
        { term: 'Materials Sales Tax', desc: 'Percent of the materials part of each line.' },
        { term: 'Contingency', desc: 'Reserve for surprises, a percent of costs.' },
        { term: 'Gross Margin', desc: 'Your overhead and profit as a percent of the client price.' },
      ] },
      { heading: 'The totals', body: 'Total Client Price is what the client pays. Direct Costs are materials and labor. Contractor Margin is overhead plus profit. Gross Margin % should stay near your target.' },
    ],
  },
  {
    id: 're-breakdown', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — allowances and actual costs',
    summary: 'Cost breakdown, client allowances, Budget vs Actual.',
    content: [
      { heading: 'Cost breakdown and allowances', steps: [
        'Turn on “Show cost breakdown”.',
        'Each line shows its split between materials, labor and subcontractor. Change it if needed (“Back to the default split” undoes it).',
        'For items the client will choose (tile, fixtures, appliances…), check “Allowance” and type the allowance amount. It is shown to the client as an allowance on the proposal and in Selections.',
      ] },
      { heading: 'Actual costs (during the job)', steps: [
        'With the project picked, click a line’s Actual cell.',
        'Enter what you spent on that line as Material, Labor and Subcontractor.',
        'The estimate shows Budget vs Actual and the variance (red = over budget) for each line and section.',
      ] },
      { heading: 'Estimate accuracy — all jobs', steps: [
        'Near the top of Remodel Estimates, click “Estimate accuracy — all jobs”.',
        '“By trade” adds up budget vs actual for each section (Tile, Plumbing…) over your Completed jobs, and shows how many jobs ran over. Red = runs over, consider raising prices; blue = runs under.',
        '“By job” shows each job’s price, cost budget, actual cost and real margin against your target. Click a job to open its estimate.',
        'Use it to adjust prices: if a trade runs over on several jobs, raise its prices in the Cost Catalog or your template.',
      ] },
      { tip: 'Only lines with an actual cost are compared, and real margin shows once a job is Completed — enter all of a job’s costs from QuickBooks for it to be right. An estimate made before this feature is included after you open it once.' },
      { tip: 'Approved change orders appear in the totals as “Approved Change Orders” — you don’t need to add them as lines.' },
    ],
  },
  {
    id: 're-subs', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — subcontractors and agreements',
    summary: 'Subs & Materials view: who does each trade, bids, scopes, agreements.',
    content: [
      { steps: [
        'In the estimate, set “View by” to “Subs & Materials”. Lines are grouped by trade.',
        'Under each trade, pick who does it in “Performed by” (from your Subcontractors directory).',
        'Optional: “Add bid” to compare bids. Bids don’t change the estimate.',
        'Open “Scope of work” and describe the work. “Save as my default scope” reuses it on future jobs.',
        'Click “Create agreement”. Check the price, payment schedule and dates.',
        'Click “Send for signature”, then “Copy link” or “Email…” to send it to the subcontractor.',
        'When the sub signs, click “Countersign”. The agreement is fully signed and locked.',
      ] },
      { list: [
        { term: 'COI warnings', desc: 'You are warned when the sub has no insurance certificate on file or it expires soon.' },
        { term: 'Take back to edit / Cancel agreement', desc: 'The link you sent stops working.' },
        { term: 'Scope changed after signing', desc: 'Use “New agreement for a changed scope”.' },
      ] },
    ],
  },
  {
    id: 're-versions', group: 'estimate', roles: ADMIN, page: 'remodel-budget', pageLabel: 'Remodel Estimates',
    title: 'Remodel Estimates — versions and deleting',
    summary: 'Keep copies of an estimate; delete a budget.',
    content: [
      { heading: 'Versions', steps: [
        'Click “Versions” at the top and save a version — for example after the first walkthrough, before sending the proposal, and after selections.',
        'Each version shows the client price, direct costs and margin, and which lines changed.',
        'Click “Restore” to put an older version back on screen.',
      ] },
      { heading: 'Delete this budget', body: 'At the bottom of the page. It removes only this project’s budget and its actual costs. The project, client, photos, updates, selections and change orders stay.' },
    ],
  },
  {
    id: 'new-home', group: 'estimate', roles: ADMIN, page: 'new-home-budget', pageLabel: 'New Home Estimates',
    title: 'New Home Estimates',
    summary: 'Quick numbers for building a new home on a lot.',
    content: [
      { body: 'A quick calculator for a new-construction (spec) home: lot price, home size, target sale price and finish level give you land, soft costs, hard costs, builder margin and selling costs, with Total Project Capital, Net Revenue and Developer Net ROI.' },
      { steps: [
        'Estimating → New Home Estimates.',
        'Type the lot price, home size and target sale price, and pick the specification level.',
        'Open any section to see its lines. Type a new amount to change a line; the reset arrow puts the formula value back.',
      ] },
      { warn: 'New Home Estimates are not saved. Write down or screenshot the numbers you want to keep.' },
    ],
  },
  {
    id: 'cost-catalog', group: 'estimate', roles: ADMIN, page: 'cost-catalog', pageLabel: 'Cost Catalog',
    title: 'Cost Catalog',
    summary: 'Your own items and prices, reused in every estimate.',
    content: [
      { heading: 'Find an item', body: 'Type in the search box at the top — item, category, supplier, notes or price, in any order. Use the category filter to narrow it. “✕ Clear” or Esc shows everything again.' },
      { heading: 'Add or change items', steps: [
        'Click “+ Add an item”.',
        'Type the item name and category, pick the unit (lump sum or per sq ft, each, etc.) and the price.',
        'Optional: materials % (how the line splits into materials and labor), notes (supplier, model) and a website link.',
        'Click “Add to catalog”. To change an item later, click Edit; to remove it, Delete.',
      ] },
      { heading: 'Use it in an estimate', body: 'Remodel Estimates → “+ Add line item” in any section → “From catalog…” → pick the item → Add.' },
      { tip: 'Changing a catalog price doesn’t change estimates that already use the item.' },
    ],
  },

  // ── Projects ────────────────────────────────────────────────────────────────
  {
    id: 'schedule', group: 'projects', roles: ADMIN, page: 'schedule', pageLabel: 'Schedule',
    title: 'Schedule',
    summary: 'Calendar of tasks for all projects.',
    content: [
      { steps: [
        'Projects → Schedule.',
        'Click + to add a task. Pick the project and task (e.g. Rough Plumbing), the start and end, the status and the assigned subcontractor.',
        'Under “Must finish before this task starts”, pick the task it depends on.',
        'Click “Schedule Task”.',
      ] },
      { list: [
        { term: 'Moving a task', desc: 'Tasks that depend on it shift automatically, and you are told how many moved.' },
        { term: 'Conflicts', desc: 'You are warned when a subcontractor or piece of equipment is booked twice.' },
        { term: 'All Projects', desc: 'Show every project, or just one.' },
        { term: 'What the client sees', desc: 'Each client sees their own project’s schedule in the portal: task name, dates and status (Scheduled, In progress, Done, Delayed). They never see the subcontractor, equipment or notes. Keep the status up to date — it shows to the client.' },
      ] },
    ],
  },
  {
    id: 'subcontractors', group: 'projects', roles: ADMIN, page: 'subcontractors', pageLabel: 'Subcontractors',
    title: 'Subcontractors',
    summary: 'Directory with insurance dates, and the standards in every agreement.',
    content: [
      { heading: 'Directory', steps: [
        'Projects → Subcontractors → “Add Subcontractor”.',
        'Type the company, trade, contact name, phone numbers and emails (separate several with commas).',
        'Add the insurance certificate (COI): its expiration date and the PDF or photo.',
        'Save. Search by trade (e.g. Drywall, HVAC) to find a sub quickly.',
      ] },
      { list: [
        { term: 'COI status', desc: 'Green when current, a warning when it expires soon, red once expired. Ask the sub for a new certificate before they start.' },
        { term: 'Standards tab', desc: 'The Subcontractor Standards and trade expectations included in every Subcontract Agreement. Edit and publish them here.' },
      ] },
    ],
  },
  {
    id: 'progress', group: 'projects', roles: ADMIN, page: 'weekly-updates', pageLabel: 'Progress Updates',
    title: 'Progress Updates',
    summary: 'The weekly update the client sees.',
    content: [
      { steps: [
        'Projects → Progress Updates → pick the project.',
        'Click “+ Post this week” (or “Edit this week” if you already posted).',
        'Fill in the current phase, progress, what was completed this week, next week’s goal and a note to the client.',
        'Add photos: upload new ones or “Choose from Photo Log”.',
        'Save. Then notify the client — a message in the app and, if you like, an email.',
      ] },
      { body: 'Earlier updates stay listed below as the project log. The client sees this week’s update, its photos and past updates in their portal.' },
      { tip: 'Post every week, even a short one. “Client not notified yet” means you haven’t sent the notice.' },
    ],
  },
  {
    id: 'photos', group: 'projects', roles: ['admin', 'client'], page: 'photo-log', pageLabel: 'Photos',
    title: 'Photos',
    summary: 'Job-site photos by category.',
    content: [
      { roles: ADMIN, heading: 'Admin — add photos', steps: [
        'Projects → Photos → pick the project.',
        'Choose a photo (JPEG, PNG or WEBP, up to 10 MB), a category, and describe what was done.',
        'Click “Post Update”.',
      ] },
      { roles: ['client'], heading: 'Client — view photos', body: 'Photos shows every photo of your project, newest first. Pick a category to filter, and tap a photo to enlarge it.' },
    ],
  },
  {
    id: 'selections', group: 'projects', roles: ['admin', 'designer', 'client'], page: 'designer-workspace', pageLabel: 'Selections',
    title: 'Selections (design and materials)',
    summary: 'Pick finishes room by room; the client approves.',
    content: [
      { roles: ['admin', 'designer'], heading: 'Admin or designer — add a selection', steps: [
        'Open Selections and pick the project.',
        'Pick the room (Kitchen, Master Bath, Living Areas…).',
        'Click “Add Design Spec”: product name, details, price, quantity, product link and notes. Check “Counts toward allowance” when it uses a client allowance.',
        'Save. The client sees it as “Pending Review”.',
      ] },
      { heading: 'Client — review selections', list: [
        { term: '✓ Approve', desc: 'Confirms the selection. It can then be ordered.' },
        { term: 'Decline Selection', desc: 'Tell us what you’d like instead (color, price, style). Your note goes to the designer.' },
        { term: 'Your Allowances', desc: 'Shows each allowance in your price and how your approved selections compare to it.' },
      ] },
      { tip: 'A selection can be edited or deleted until the client acts on it.' },
    ],
  },
  {
    id: 'change-orders', group: 'projects', roles: ['admin', 'client'], page: 'approvals', pageLabel: 'Change Orders',
    title: 'Change Orders',
    summary: 'Any change in price, approved by the client.',
    content: [
      { roles: ADMIN, heading: 'Admin — create a change order', steps: [
        'Projects → Change Orders → “Add Change Order”.',
        'Pick the project, type a title, pick a category and describe the change and the reason.',
        'Type the original cost and the new cost. Click “Create Change Order”.',
        'The client approves it in their portal (“Digitally Approve”).',
      ] },
      { roles: ADMIN, body: 'Approved change orders are added to the estimate’s totals, and Payments offers to add them to the payment schedule.' },
      { roles: ['client'], heading: 'Client', body: 'Change orders waiting for you show “Pending Approval” with the original and revised cost. Click “Digitally Approve” to accept, or message us with questions. In the PIN portal, click “✓ Approve” or “✕ Decline” and type your full name to sign.' },
    ],
  },
  {
    id: 'payments', group: 'projects', roles: ADMIN, page: 'payments', pageLabel: 'Payments',
    title: 'Payments',
    summary: 'The client’s payment schedule: due, invoiced, paid, overdue.',
    content: [
      { steps: [
        'Projects → Payments → pick the project.',
        'Click “Create payment schedule”. If the contract is in the app, its payments are filled in; otherwise type them from the signed contract.',
        'For each payment, set the due date. When you invoice it, set the status to “Invoiced” (and the QuickBooks # if you use it). When it is paid, set “Paid”.',
        'Use “+ Add a payment” for extra payments. Approved change orders can be added to the schedule with one click.',
      ] },
      { list: [
        { term: 'Overdue', desc: 'A payment past its due date that isn’t paid shows red here and on the Dashboard’s “Owed to you”.' },
        { term: 'Totals', desc: 'Contract + change orders, paid, invoiced and waiting, and left to collect.' },
      ] },
      { tip: 'Due dates can be changed at any time.' },
    ],
  },

  {
    id: 'punch-list', group: 'projects', roles: ADMIN, page: 'punch-list', pageLabel: 'Punch List',
    title: 'Punch List & Warranty',
    summary: 'Final fixes before closing a job, and warranty requests after it.',
    content: [
      { heading: 'Punch list (end of the job)', steps: [
        'Projects → Punch List → pick the project.',
        'At the final walk-through, type each fix under “Punch list” and click Add (e.g. “Touch up paint by the back door”).',
        'As you go, set each item To do → Scheduled → Done. The client sees the list in their portal as “Final checklist”.',
        'When everything is done, change the project’s stage to Completed on the Dashboard.',
      ] },
      { heading: 'Warranty requests (after the job)', steps: [
        'Once a project’s stage is Completed, the client sees a “Report a problem” button in their portal (both sign-in options).',
        'New requests show on the Dashboard in an orange “Warranty requests” card. Click the project name to open it here.',
        'Type a “Note to client” (e.g. “We’ll be there Tuesday morning”) — the client sees it — and set the status to Scheduled, then Done when fixed.',
        'If a client calls or texts instead, add the request yourself under “Warranty requests”.',
      ] },
      { list: [
        { term: 'What the client sees', desc: 'Each item’s title, details, status and your note to client. Nothing else.' },
        { term: 'Dashboard', desc: 'Project cards show “Punch list: N to do” while items are open.' },
      ] },
      { tip: 'The contract gives a one-year workmanship warranty. The date a request was reported is shown on each item, so you can check it was within the warranty.' },
    ],
  },

  // ── Communication ──────────────────────────────────────────────────────────
  {
    id: 'messages', group: 'comms', roles: ['admin', 'client'], page: 'messages', pageLabel: 'Messages',
    title: 'Messages',
    summary: 'Chat between Orozco Homes and the client.',
    content: [
      { steps: [
        'Open Messages. Admins: pick the client’s conversation first.',
        'Type in the box at the bottom and press Enter or Send. Use the photo button to attach a picture.',
        'The other side sees it right away. A red number on Messages means unread messages.',
      ] },
    ],
  },
  {
    id: 'client-portal', group: 'comms', roles: ADMIN, page: 'client-portal', pageLabel: 'Client Portal',
    title: 'Client Portal (what your client sees)',
    summary: 'Preview the client’s view of a project.',
    content: [
      { body: 'Open a project from the Dashboard, then Communication → Client Portal to see the “Contractor View” of what the client sees: project status and phase, overall progress, this week’s update and photos, past updates, the schedule (task names, dates and status), the progress gallery, design selections to approve, proposals and contracts to sign, change orders, and the punch list and warranty requests.' },
      { tip: 'Check it after posting a weekly update or sending a document, to be sure it looks right to the client.' },
    ],
  },
  {
    id: 'client-guide', group: 'comms', roles: ['client'],
    title: 'Your project portal',
    summary: 'For clients: signing in and what you can do.',
    content: [
      { heading: 'Signing in', steps: [
        'Open the app link Orozco Homes sent you.',
        'Choose to sign in with your project PIN, then type your email and the 4-digit PIN (or sign in with your email and password).',
        'Your project opens. Only your project is visible.',
      ] },
      { heading: 'What you can do', list: [
        { term: 'Follow progress', desc: 'The current phase, overall progress, this week’s update and photos, and past updates.' },
        { term: 'See the schedule', desc: 'What’s being worked on, what’s coming next and the dates. Click “Show finished work” to see what’s done. Dates can change with weather, inspections and materials.' },
        { term: 'Sign documents', desc: 'Proposals and contracts sent to you can be reviewed and signed right in the portal.' },
        { term: 'Approve selections', desc: 'Approve or decline materials and finishes, with a note, and see how they compare with your allowances. Works with both sign-in options.' },
        { term: 'Approve change orders', desc: 'Review the cost change and approve or decline it. In the PIN portal you sign by typing your full name.' },
        { term: 'Final checklist & warranty', desc: 'Near the end of the job, see the last items we will finish. After the job is complete, click “Report a problem” to tell us about anything covered by your one-year warranty — you’ll see our reply and when it’s fixed. For a water leak or anything urgent, call us right away.' },
        { term: 'Message us', desc: 'Ask questions and send photos any time.' },
      ] },
    ],
  },

  // ── Tips & answers ─────────────────────────────────────────────────────────
  {
    id: 'mistakes', group: 'help', roles: ADMIN,
    title: 'Common mistakes and how to avoid them',
    summary: 'Read this once — it saves headaches.',
    content: [
      { list: [
        { term: 'Estimate not saved', desc: 'It was built with “No project (unsaved estimate)”. Always pick the project first, and wait for “Saved”.' },
        { term: 'Lines disappeared', desc: 'The project type was changed, or “Apply my template” was clicked. If you saved a Version, restore it.' },
        { term: 'Internal numbers sent to a client', desc: 'Only send the proposal and contract. Export Budget (Internal) and Materials List show your costs and margin.' },
        { term: 'Client sees an old document', desc: 'After changing a sent proposal or contract, click “Re-send to Client”.' },
        { term: 'Proposal or contract in the wrong portal', desc: 'Check “Project (Client Portal)” before sending.' },
        { term: 'Sub starts without insurance', desc: 'Check the COI status in Subcontractors before the start date.' },
        { term: 'Don’t see a new feature', desc: 'Refresh the page with Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac).' },
      ] },
    ],
  },
];

/** The sections a reader with this role sees. */
export function guideSectionsFor(role) {
  const r = ['admin', 'designer', 'client'].includes(role) ? role : 'client';
  return GUIDE_SECTIONS.filter((s) => s.roles.includes(r))
    .map((s) => ({ ...s, content: s.content.filter((b) => !b.roles || b.roles.includes(r)) }));
}

/** All the words in a section, lowercased, for the guide's search box. */
// Every piece of text in a section, in reading order (lists as "Term: description").
export function sectionPieces(section) {
  const parts = [];
  for (const b of section.content) {
    parts.push(b.heading, b.body, b.tip, b.warn, ...(b.steps ?? []));
    for (const it of b.list ?? []) parts.push(it.term ? `${it.term}: ${it.desc}` : it.desc);
  }
  return parts.filter(Boolean);
}

export function sectionText(section) {
  return [section.title, section.summary, ...sectionPieces(section)].join(' ').toLowerCase();
}

// Search: sections containing every word, best first (word in the title, then
// most mentions), each with the sentence that best shows where the word is.
// A searched word matches at the start of a word ("lien" finds "lien waiver", not "client").
export function wordStartRegex(word, flags = 'i') {
  return new RegExp(`(?<![a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, flags);
}

export function searchGuide(sections, words) {
  const res = words.map((w) => wordStartRegex(w, 'gi'));
  const count = (text, re) => (text.match(re) ?? []).length;
  return sections
    .map((s) => {
      const text = sectionText(s);
      if (!res.every((re) => count(text, re) > 0)) return null;
      const title = `${s.title} ${s.summary ?? ''}`.toLowerCase();
      const score = res.reduce((n, re) => n + (count(title, re) ? 100 : 0) + count(text, re), 0);
      const pieces = sectionPieces(s);
      const hits = (p) => res.filter((re) => count(p, re) > 0).length;
      const best = pieces.reduce((a, p) => (hits(p) > hits(a ?? '') ? p : a), null);
      return { section: s, score, snippet: best ? trimAround(best, words) : null };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}

function trimAround(text, words, max = 180) {
  if (text.length <= max) return text;
  const at = Math.min(...words.map((w) => text.search(wordStartRegex(w))).filter((i) => i >= 0));
  const start = Math.max(0, Math.min(at - 60, text.length - max));
  return `${start > 0 ? '… ' : ''}${text.slice(start, start + max).trim()}${start + max < text.length ? ' …' : ''}`;
}
