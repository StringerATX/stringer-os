// ============================================================
// STRINGER OS — Code.gs (Final + Schedule)
// ============================================================

var CONFIG = {
  SHEET_ID: '1JoUPnPHXrhj6D5XEy86vdw6iuvopk7XlDq-c9wXaNhs',
};

var TOKENS = {
  'REDACTED_OWNER_TOKEN':       { name: 'Mac',      role: 'owner' },
  'REDACTED_CREW_TOKEN_1': { name: 'Christian', role: 'crew'  },
  'REDACTED_CREW_TOKEN_2':  { name: 'Mitchell',  role: 'crew'  },
};

var TRADES = [
  'Administrative','Carpentry','City of Austin','Concrete','Drywall',
  'Electric','Flooring','Framing','General','HVAC','Inspections','Lighting',
  'Painting','Plumbing','Questions','Roofing','Tile','Wallpaper'
];

// ─── ENTRY POINT ─────────────────────────────────────────────
function doGet(e) {
  var token  = (e && e.parameter && e.parameter.t)      ? e.parameter.t      : '';
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';
  var user   = TOKENS[token];

  if (user) {
    var output;
    try {
      var result;
      if (!action) {
        result = getAppData_(user);
      } else {
        result = handleAction_(action, e.parameter, user);
        try { logChange_(user, action, e.parameter, result); } catch (logErr) {}
      }
      output = ContentService.createTextOutput(JSON.stringify(result));
    } catch(err) {
      output = ContentService.createTextOutput(JSON.stringify({error: err.message}));
    }
    output.setMimeType(ContentService.MimeType.JSON);
    return output;
  }

  var tmpl = HtmlService.createTemplateFromFile('index');
  try {
    var sessionUser = getSessionUser_();
    tmpl.data = sessionUser
      ? JSON.stringify(getAppData_(sessionUser))
      : JSON.stringify({error:'unauthorized', email: Session.getActiveUser().getEmail()});
  } catch(err) {
    tmpl.data = JSON.stringify({error: err.message});
  }
  return tmpl.evaluate()
    .setTitle('Stringer OS')
    .setSandboxMode(HtmlService.SandboxMode.IFRAME)
    .addMetaTag('viewport','width=device-width, initial-scale=1, minimum-scale=1');
}

// ─── ACTION ROUTER ───────────────────────────────────────────
function handleAction_(action, p, user) {
  if (action === 'updateTaskStatus')     return updateTaskStatus(p.id, p.status);
  if (action === 'updateTaskPriority')   return updateTaskPriority(p.id, p.priority);
  if (action === 'updateTaskToday')      return updateTaskToday(p.id, p.on);
  if (action === 'toggleShoppingStatus') return toggleShoppingStatus(p.id);
  if (action === 'updateShoppingItem')   return updateShoppingItem(p.id, { material: p.material, project: p.project, trade: p.trade, qty: p.qty, unitCost: p.unitCost, vendor: p.vendor, notes: p.notes });
  if (action === 'deleteProject')        return deleteProject(p.id, p.reason || '', user);
  if (action === 'updateArea')           return updateArea_(p.area, p.nextStep, user);
  if (action === 'answerWaiting')        return answerWaiting_(p.id, p.answer, p.question, user);
  if (action === 'skipWaiting')          return skipWaiting_(p.id, p.question, user);
  if (action === 'updateProject')        return updateProject(p.id, { name: p.name, status: p.status, client: p.client, location: p.location, color: p.color, budget: p.budget, actual: p.actual, permitNum: p.permitNum, jurisdiction: p.jurisdiction, inspectionsReq: p.inspectionsReq, percentComplete: p.percentComplete }, user);
  if (action === 'updateTaskNotes')      return updateTaskNotes(p.id, p.notes);
  if (action === 'updateTaskDescription') return updateTaskDescription(p.id, p.description);
  if (action === 'deleteTask')           return deleteTask(p.id, p.reason || '');
  if (action === 'archiveDoneTasks')     return archiveDoneTasks(p.days, user);
  if (action === 'restoreTask')          return restoreTask(p.id);
  if (action === 'updateScheduleEntry')  return updateScheduleEntry(p.id, { date: p.date, person: p.person, startTime: p.startTime, endTime: p.endTime, location: p.location, project: p.project, notes: p.notes, status: p.status });
  if (action === 'addScheduleEntry')     return addScheduleEntry({ date: p.date, person: p.person, startTime: p.startTime, endTime: p.endTime, location: p.location, project: p.project, notes: p.notes });
  if (action === 'deleteScheduleEntry')  return deleteScheduleEntry(p.id, p.reason || '');
  if (action === 'addTask')              return addTask({ project: p.project, trade: p.trade, description: p.description, assignedTo: p.assignedTo, priority: p.priority, actionItem: p.actionItem||'', source: p.source||'App' });
  if (action === 'addShoppingItem')      return addShoppingItem({ project: p.project, trade: p.trade, material: p.material, qty: p.qty, unitCost: p.unitCost, vendor: p.vendor, source: p.source||'App' });
  if (action === 'savePersonalItems')    return user.role !== 'owner' ? {error: 'owner only'} : savePersonalItems(JSON.parse(p.items || '[]'));
  if (action === 'saveIdeas')            return user.role !== 'owner' ? {error: 'owner only'} : saveIdeas(JSON.parse(p.ideas || '[]'));
  if (action === 'addPerson')            return addPerson({ name: p.name, role: p.role, email: p.email, phone: p.phone, note: p.note, type: p.type });
  if (action === 'updateLastContact')    return updateLastContact(p.id, p.note, p.nextAction);
  if (action === 'updatePersonType')     return updatePersonType(p.id, p.type, p.role);
  if (action === 'updateTaskAssignee')   return updateTaskAssignee(p.id, p.assignedTo);
  if (action === 'addVoiceEntry')        return addVoiceEntry(p.raw);
  if (action === 'processVoiceEntry')    return processVoiceEntry(p.id);
  if (action === 'getPhotos')            return getPhotos_(p.projectId, p.taskId);
  if (action === 'getPhoto')             return getPhoto_(p.id);
  if (action === 'deletePhoto')          return deletePhoto_(p.id, user);
  if (action === 'addProject')           return addProject({ name: p.name, status: p.status, client: p.client, location: p.location, color: p.color, budget: p.budget, permitNum: p.permitNum }, user);
  return {error: 'Unknown action: ' + action};
}

// ─── AREAS (2026-12-06) ──────────────────────────────────────
// The AREAS tab is Mac's map of what he has going: Area, Kind, Chat, Next step,
// Who, Last moved, Notes. Kind is push / rhythm / done. The MAC tab shows every
// row that is not done, owner only. Columns are found by header so a moved or
// inserted column cannot read or write the wrong cell.
function areaCols_(head) {
  var c = {};
  head.forEach(function(h, i) { c[String(h).trim().toLowerCase()] = i; });
  return {area: c['area'], kind: c['kind'], chat: c['chat'], next: c['next step'], who: c['who'], moved: c['last moved'], notes: c['notes']};
}
function readAreas_(ss) {
  var sh = ss.getSheetByName('AREAS');
  if (!sh) return [];
  var v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var c = areaCols_(v[0]);
  if (c.area === undefined) return [];
  var g = function(row, i) { return i === undefined ? '' : plainCell_(row[i]); };
  var out = [];
  for (var r = 1; r < v.length; r++) {
    var name = g(v[r], c.area);
    if (!name) continue;
    var kind = g(v[r], c.kind).toLowerCase();
    if (kind === 'done') continue;
    out.push({Area: name, Kind: kind, Chat: g(v[r], c.chat), NextStep: g(v[r], c.next), Who: g(v[r], c.who),
              LastMoved: g(v[r], c.moved), Notes: g(v[r], c.notes)});
  }
  return out;
}
// Owner only. Sets Next step and stamps Last moved with today, as plain text.
function updateArea_(area, nextStep, user) {
  if (!user || user.role !== 'owner') return {error: 'owner only'};
  if (!area) return {error: 'area required'};
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName('AREAS');
  if (!sh) return {error: 'no AREAS tab'};
  var v = sh.getDataRange().getValues();
  var c = areaCols_(v[0]);
  if (c.area === undefined || c.next === undefined || c.moved === undefined) return {error: 'AREAS header missing Area, Next step or Last moved'};
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][c.area]).trim() !== String(area).trim()) continue;
    var day = today_();
    sh.getRange(r + 1, c.next + 1).setValue(String(nextStep || ''));
    sh.getRange(r + 1, c.moved + 1).setNumberFormat('@').setValue(day);
    return {success: true, lastMoved: day};
  }
  return {error: 'not found'};
}

// ─── WAITING (2027-01-01) ────────────────────────────────────
// The open questions Mac's Claude chats leave for him, shown on the NEXT screen.
// Owner only. Columns are found by header. Chats write ID, Chat, Chat link, Question,
// Asked at, Status. The app writes Answer + Answered at (the same two the phone
// widget writes, so the scheduled "act on widget answers" run picks them up) and
// "Not now". Hazel writes Picks, Picks for and Rank. Picks only count while
// "Picks for" still equals the question, so a chat that changes its question can
// never show the old question's buttons. Same idea for Not now.
function waitCols_(head) {
  var c = {};
  head.forEach(function(h, i) { c[String(h).trim().toLowerCase()] = i; });
  return {id: c['id'], chat: c['chat'], link: c['chat link'], q: c['question'], asked: c['asked at'], status: c['status'],
          answer: c['answer'], answeredAt: c['answered at'], notNow: c['not now'], picks: c['picks'], picksFor: c['picks for'], rank: c['rank']};
}
function waitStamp_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); }
function readWaiting_(ss) {
  var sh = ss.getSheetByName('WAITING');
  if (!sh) return {items: [], hazel: ''};
  var v = sh.getDataRange().getDisplayValues();
  var c = waitCols_(v[0]), out = [], hazel = '';
  if (c.id === undefined || c.q === undefined || c.status === undefined) return {items: [], hazel: ''};
  var g = function(row, i) { return i === undefined ? '' : String(row[i] || '').trim(); };
  for (var r = 1; r < v.length; r++) {
    var id = g(v[r], c.id), q = g(v[r], c.q), link = g(v[r], c.link), chat = g(v[r], c.chat);
    if (!/^https:\/\/claude\.ai\//.test(link)) link = '';
    if (link && chat.toLowerCase() === 'hazel') hazel = link;
    if (!id || !q || g(v[r], c.status).toLowerCase() !== 'open') continue;
    var nn = g(v[r], c.notNow), cut = nn.indexOf(' | ');
    out.push({ID: id, Chat: chat, Link: link, Question: q, AskedAt: g(v[r], c.asked), Answer: g(v[r], c.answer),
              NotNow: cut > 0 && nn.slice(cut + 3) === q ? nn.slice(0, cut) : '',
              Picks: g(v[r], c.picksFor) === q ? g(v[r], c.picks).split('|').map(function(x) { return x.trim(); }).filter(String).slice(0, 4) : [],
              Rank: Number(g(v[r], c.rank)) || 0});
  }
  return {items: out, hazel: hazel};
}
// Finds the open row by ID and checks it still asks what Mac was looking at.
function waitRow_(id, question, user) {
  if (!user || user.role !== 'owner') return {error: 'owner only'};
  if (!id) return {error: 'id required'};
  var sh = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('WAITING');
  if (!sh) return {error: 'no WAITING tab'};
  var v = sh.getDataRange().getDisplayValues(), c = waitCols_(v[0]);
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][c.id]).trim() !== String(id)) continue;
    if (String(v[r][c.status]).trim().toLowerCase() !== 'open') return {error: 'that one is already handled'};
    if (String(v[r][c.q]).trim() !== String(question || '').trim()) return {error: 'that chat just changed its question'};
    return {sh: sh, row: r + 1, c: c};
  }
  return {error: 'not found'};
}
// An empty answer takes the last one back (Undo).
function answerWaiting_(id, answer, question, user) {
  var w = waitRow_(id, question, user);
  if (w.error) return w;
  if (w.c.answer === undefined || w.c.answeredAt === undefined) return {error: 'WAITING header missing Answer or Answered at'};
  var a = String(answer || '').trim().slice(0, 1000);
  w.sh.getRange(w.row, w.c.answer + 1).setNumberFormat('@').setValue(a);
  w.sh.getRange(w.row, w.c.answeredAt + 1).setNumberFormat('@').setValue(a ? waitStamp_() : '');
  return {success: true};
}
function skipWaiting_(id, question, user) {
  var w = waitRow_(id, question, user);
  if (w.error) return w;
  if (w.c.notNow === undefined) return {error: 'WAITING header missing Not now'};
  var at = waitStamp_();
  w.sh.getRange(w.row, w.c.notNow + 1).setNumberFormat('@').setValue(at + ' | ' + String(question).trim());
  return {success: true, notNow: at};
}

// ─── CHANGE LOG (2026-12-04) ─────────────────────────────────
// Every write anyone makes in the app, with who made it. The Hazel chat's full
// sweep reads this so the crew's taps (DONE, new tasks, materials, schedule edits)
// get checked against what Mac's chat knows. Read-only actions are skipped, and a
// failure to log can never fail the write itself (callers wrap this in try).
var LOG_SKIP = {getPhotos: 1, getPhoto: 1};
var LOG_KEYS = ['id', 'project', 'projectId', 'taskId', 'status', 'priority', 'assignedTo', 'description',
                'material', 'qty', 'vendor', 'date', 'person', 'on', 'notes', 'reason', 'raw', 'name', 'mime', 'area', 'nextStep', 'answer'];
function logChange_(user, action, p, result) {
  if (!action || LOG_SKIP[action]) return;
  p = p || {};
  var bits = [];
  LOG_KEYS.forEach(function(k) {
    if (p[k] === undefined || p[k] === null || p[k] === '') return;
    bits.push(k + '=' + String(p[k]).replace(/\s+/g, ' ').slice(0, 120));
  });
  if (action === 'savePersonalItems' || action === 'saveIdeas') bits = ['(whole list saved)'];
  var ok = result && !result.error;
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName('CHANGES');
  if (!sh) { sh = ss.insertSheet('CHANGES'); sh.getRange(1, 1, 1, 5).setValues([['When', 'By', 'Action', 'Detail', 'Result']]); sh.setFrozenRows(1); }
  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, 5).setNumberFormat('@').setValues([[when, user.name, action, bits.join(' | ').slice(0, 1500),
    ok ? 'ok' : ('FAILED ' + String((result && result.error) || '')).slice(0, 200)]]);
}

// ─── CALENDAR (2026-12-04) ───────────────────────────────────
// Mac's Google Calendar on the Schedule tab, read-only, OWNER ONLY. It holds
// personal appointments, so it is left out of the crew payload
// entirely, not hidden in the UI (same rule as Budget/Actual).
// MAC's DAY is the recurring rhythm blocks the MAC tab already shows, so it is
// skipped, along with holiday and moon-phase calendars.
var CAL_SKIP = ["MAC's DAY", 'Phases of the Moon'];
var CAL_DAYS = 14;

function calendarEvents_(days) {
  var tz = Session.getScriptTimeZone();
  var start = new Date(); start.setHours(0, 0, 0, 0);
  var end = new Date(start.getTime() + (days || CAL_DAYS) * 86400000);
  var out = [];
  CalendarApp.getAllCalendars().forEach(function(cal) {
    var name = cal.getName();
    if (CAL_SKIP.indexOf(name) >= 0 || /#holiday@/.test(cal.getId())) return;
    if (!cal.isOwnedByMe()) return;
    cal.getEvents(start, end).forEach(function(ev) {
      var allDay = ev.isAllDayEvent();
      var s = ev.getStartTime(), e = ev.getEndTime();
      out.push({
        ID: 'cal-' + ev.getId().replace(/@.*/, '') + '-' + Utilities.formatDate(s, tz, 'yyyyMMdd'),
        Title: ev.getTitle(), Calendar: name, AllDay: allDay,
        Date: Utilities.formatDate(s, tz, 'yyyy-MM-dd'),
        EndDate: Utilities.formatDate(allDay ? new Date(e.getTime() - 1000) : e, tz, 'yyyy-MM-dd'),
        StartTime: allDay ? '' : Utilities.formatDate(s, tz, 'h:mm a'),
        EndTime: allDay ? '' : Utilities.formatDate(e, tz, 'h:mm a'),
        Location: ev.getLocation() || ''
      });
    });
  });
  out.sort(function(a, b) { return (a.Date + (a.AllDay ? '0' : '1') + a.StartTime).localeCompare(b.Date + (b.AllDay ? '0' : '1') + b.StartTime); });
  return out;
}

// Run from the editor to (re)grant Calendar and outside-web access in one consent.
function checkCalendarAccess() {
  Logger.log('Calendar OK: ' + calendarEvents_(1).length + ' events today');
  Logger.log('Fetch OK: ' + UrlFetchApp.fetch('https://api.anthropic.com', {muteHttpExceptions: true}).getResponseCode());
}

// ─── HAZEL IN THE APP (2026-12-04) ───────────────────────────
// The Hazel tab (owner) and the crew's HAZEL sub-tab. Calls the Anthropic
// Messages API with the board as context and a small set of tools that map onto
// the app's existing write actions. She is the hands on the board, not the Hazel
// Jones chat: no chat memory, no Gmail.
//
// The API key lives ONLY in Script Properties as ANTHROPIC_KEY. Never in this file.
// Every tool re-checks the role server-side; the tool list a user gets is also
// filtered, but the filter is not the gate.
var HZ = {
  MODEL: 'claude-sonnet-5-5',
  MAX_TOKENS: 4096,  // she thinks before answering; 1024 ran out on Mac's full board
  CAP: {owner: 300, crew: 40, work: 40},  // questions per person per day
  TURNS: 6                                  // tool round trips per question
};

var HZ_TOOLS = [
  {name: 'add_task', roles: ['owner', 'crew', 'work'],
   description: 'Add a task to a project.',
   input_schema: {type: 'object', properties: {
     project_id: {type: 'string'}, description: {type: 'string'},
     assigned_to: {type: 'string', description: 'Mac, Christian, Mitchell, Crew, Tracy or a sub by name. Default Crew.'},
     priority: {type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW']}, trade: {type: 'string'}},
     required: ['project_id', 'description']}},
  {name: 'set_task_status', roles: ['owner', 'crew', 'work'],
   description: 'Change a task status. Use DONE when something is finished.',
   input_schema: {type: 'object', properties: {
     task_id: {type: 'string'}, status: {type: 'string', enum: ['NEW', 'IN PROGRESS', 'ON HOLD', 'DONE']}},
     required: ['task_id', 'status']}},
  {name: 'add_task_note', roles: ['owner', 'crew', 'work'],
   description: 'Add a line to the notes on a task.',
   input_schema: {type: 'object', properties: {task_id: {type: 'string'}, note: {type: 'string'}}, required: ['task_id', 'note']}},
  {name: 'set_task_today', roles: ['owner'],
   description: 'Star a task for today, or unstar it.',
   input_schema: {type: 'object', properties: {task_id: {type: 'string'}, on: {type: 'boolean'}}, required: ['task_id', 'on']}},
  {name: 'add_material', roles: ['owner', 'crew'],
   description: 'Add a material to the shopping list for a project.',
   input_schema: {type: 'object', properties: {
     project_id: {type: 'string'}, material: {type: 'string'}, qty: {type: 'number'},
     vendor: {type: 'string'}, trade: {type: 'string'}, unit_cost: {type: 'number'}},
     required: ['project_id', 'material']}},
  {name: 'mark_material_bought', roles: ['owner', 'crew'],
   description: 'Mark a shopping list material as bought.',
   input_schema: {type: 'object', properties: {material_id: {type: 'string'}}, required: ['material_id']}},
  {name: 'add_schedule_entry', roles: ['owner'],
   description: 'Book someone on the schedule. Date as YYYY-MM-DD, times like 8:00 AM. Skip weekends unless told.',
   input_schema: {type: 'object', properties: {
     date: {type: 'string'}, person: {type: 'string'}, start_time: {type: 'string'}, end_time: {type: 'string'},
     location: {type: 'string'}, project_id: {type: 'string'}, notes: {type: 'string'}},
     required: ['date', 'person', 'project_id']}},
  {name: 'clear_inbox_item', roles: ['owner'],
   description: 'Mark a voice inbox item handled, after you have turned it into a task or material, or Mac says to drop it.',
   input_schema: {type: 'object', properties: {inbox_id: {type: 'string'}}, required: ['inbox_id']}}
];

function hzSystem_(user, board) {
  var lines = [
    'You are Hazel, the ops assistant inside Stringer OS, the field app for Stringer Industries, a commercial general contractor in Austin TX run by Mac.',
    'You are talking with ' + user.name + ' (' + (user.role === 'owner' ? 'the owner' : user.role) + '). Today is ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'EEEE yyyy-MM-dd') + '.',
    'Talk plain. Short sentences. No em dashes, no fluff, no restating the question. Lead with the answer. Steps go one per line.',
    'Replies may be read aloud in a truck, so keep them under about 80 words unless asked for more.',
    'For materials and parts, lead with local Austin places they can drive to (Home Depot, Lowe\'s, local supply houses). Mail order only as a fallback.',
    'When asked to change the board, use the tools, then say in one short line what you changed. Use only ids from the board below. If the project or task is unclear, ask one short question instead of guessing.',
    'Do not report what you checked and ruled out. Give the actionable answer.'
  ];
  if (user.role === 'owner') lines.push('Voice inbox items are things Mac said to Google from the truck. When he asks you to sort them, turn each into a task or material on the right project, then clear it. If one is unclear, ask.');
  else lines.push('Never discuss money, budgets, invoices or payments. Say that is a question for Mac.');
  lines.push('BOARD (JSON):\n' + JSON.stringify(board));
  return lines.join('\n');
}

function hzBoard_(user, projectId) {
  var d = getAppData_(user);
  var PDONE = {COMPLETE: 1, CLOSED: 1, CANCELLED: 1, DONE: 1};
  var name = {};
  d.projects.forEach(function(p) { name[p.ID] = p.Name; });
  var today = today_();
  var b = {
    projects: d.projects.filter(function(p) { return !PDONE[p.Status]; }).map(function(p) {
      var o = {id: p.ID, name: p.Name, status: p.Status, client: p.Client, location: p.Location, complete: p.PercentComplete};
      if (user.role === 'owner') { o.budget = p.Budget; o.actual = p.Actual; }
      return o;
    }),
    open_tasks: d.tasks.filter(function(t) { return t.Status !== 'DONE'; }).map(function(t) {
      return {id: t.ID, project: t.Project, task: String(t.Description || '').slice(0, 140), who: t.AssignedTo,
              priority: t.Priority, status: t.Status, today: t.Today === today};
    }),
    materials_needed: d.shopping.filter(function(s) { return s.Status !== 'BOUGHT'; }).map(function(s) {
      return {id: s.ID, project: s.Project, material: s.Material, qty: s.Qty, vendor: s.Vendor};
    }),
    schedule: d.schedule.filter(function(e) { return e.Date >= today; }).slice(0, 40).map(function(e) {
      return {date: e.Date, who: e.Person, start: e.StartTime, end: e.EndTime, project: e.Project, location: e.Location};
    })
  };
  if (user.role === 'owner') {
    b.voice_inbox = d.voiceInbox.map(function(v) { return {id: v.ID, said: v.Raw, when: v.CreatedAt}; });
    var wk = Utilities.formatDate(new Date(Date.now() + 7 * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    b.calendar_next_7_days = (d.calendar || []).filter(function(c) { return c.Date && c.Date < wk; })
      .map(function(c) { return [c.Date, c.StartTime || 'all day', c.Title, c.Location].join(' | '); });
  }
  if (projectId && name[projectId]) b.asking_about_project = {id: projectId, name: name[projectId]};
  return b;
}

// One tool call. Re-checks role and ids every time; returns a short result string.
function hzRun_(tool, a, user) {
  var def = HZ_TOOLS.filter(function(t) { return t.name === tool; })[0];
  if (!def || def.roles.indexOf(user.role) < 0) return {ok: false, msg: 'not allowed for ' + user.name};
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var hasRow = function(tab, id) {
    var v = ss.getSheetByName(tab).getDataRange().getValues();
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(id)) return v[i];
    return null;
  };
  var crewCanTouch = function(row) {
    if (user.role === 'owner') return true;
    var who = String(row[4] || '');
    return who === user.name || (user.role === 'crew' && who === 'Crew');
  };
  if (tool === 'add_task') {
    if (!hasRow('PROJECTS', a.project_id)) return {ok: false, msg: 'no project ' + a.project_id};
    var r = addTask({project: a.project_id, description: a.description, assignedTo: a.assigned_to || (user.role === 'owner' ? 'Crew' : user.name),
                     priority: a.priority || 'MEDIUM', trade: a.trade || 'General', source: 'Hazel'});
    return {ok: !!r.success, msg: 'Added task: ' + a.description};
  }
  if (tool === 'set_task_status' || tool === 'add_task_note' || tool === 'set_task_today') {
    var row = hasRow('TASKS', a.task_id);
    if (!row) return {ok: false, msg: 'no task ' + a.task_id};
    if (!crewCanTouch(row)) return {ok: false, msg: 'that task is not assigned to ' + user.name};
    if (tool === 'set_task_status') {
      if (['NEW', 'IN PROGRESS', 'ON HOLD', 'DONE'].indexOf(a.status) < 0) return {ok: false, msg: 'bad status'};
      updateTaskStatus(a.task_id, a.status);
      return {ok: true, msg: a.status + ': ' + row[3]};
    }
    if (tool === 'add_task_note') {
      var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'M/d');
      var notes = String(row[8] || '');
      updateTaskNotes(a.task_id, (notes ? notes + '\n' : '') + stamp + ' ' + user.name + ': ' + a.note);
      return {ok: true, msg: 'Note on: ' + row[3]};
    }
    updateTaskToday(a.task_id, a.on ? 'true' : 'false');
    return {ok: true, msg: (a.on ? 'Starred for today: ' : 'Unstarred: ') + row[3]};
  }
  if (tool === 'add_material') {
    if (!hasRow('PROJECTS', a.project_id)) return {ok: false, msg: 'no project ' + a.project_id};
    addShoppingItem({project: a.project_id, material: a.material, qty: a.qty || 1, vendor: a.vendor || 'TBD',
                     trade: a.trade || 'General', unitCost: a.unit_cost || '', source: 'Hazel'});
    return {ok: true, msg: 'Added material: ' + a.material};
  }
  if (tool === 'mark_material_bought') {
    var m = hasRow('SHOPPING', a.material_id);
    if (!m) return {ok: false, msg: 'no material ' + a.material_id};
    if (m[7] !== 'BOUGHT') toggleShoppingStatus(a.material_id);
    return {ok: true, msg: 'Bought: ' + m[3]};
  }
  if (tool === 'add_schedule_entry') {
    if (!hasRow('PROJECTS', a.project_id)) return {ok: false, msg: 'no project ' + a.project_id};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date))) return {ok: false, msg: 'date must be YYYY-MM-DD'};
    addScheduleEntry({date: a.date, person: a.person, startTime: a.start_time || '', endTime: a.end_time || '',
                      location: a.location || '', project: a.project_id, notes: a.notes || ''});
    return {ok: true, msg: 'Booked ' + a.person + ' ' + a.date};
  }
  if (tool === 'clear_inbox_item') {
    var r2 = processVoiceEntry(a.inbox_id);
    return {ok: !!r2.success, msg: 'Cleared inbox item'};
  }
  return {ok: false, msg: 'unknown tool'};
}

function hzCall_(key, body) {
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {'x-api-key': key, 'anthropic-version': '2023-06-01'},
    payload: JSON.stringify(body)
  });
  var j = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() !== 200) throw new Error((j.error && j.error.message) || ('HTTP ' + res.getResponseCode()));
  return j;
}

function askHazel_(p, user) {
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
  if (!key) return {error: 'Hazel is not switched on yet. She needs the ANTHROPIC_KEY script property.'};
  var props = PropertiesService.getScriptProperties();
  var capKey = 'hzcap_' + user.name + '_' + today_();
  var used = Number(props.getProperty(capKey) || 0);
  if (used >= (HZ.CAP[user.role] || 40)) return {error: 'Daily limit reached for ' + user.name + '. Resets tomorrow.'};
  props.setProperty(capKey, String(used + 1));

  var msgs = (p.messages || []).slice(-16).filter(function(m) {
    return (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim();
  }).map(function(m) { return {role: m.role, content: String(m.content).slice(0, 4000)}; });
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  // The API wants turns to alternate. A failed reply leaves two user turns in a row.
  msgs = msgs.reduce(function(acc, m) {
    if (acc.length && acc[acc.length - 1].role === m.role) acc[acc.length - 1].content += '\n' + m.content;
    else acc.push(m);
    return acc;
  }, []);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return {error: 'nothing to answer'};
  var question = msgs[msgs.length - 1].content;
  if (p.image && String(p.image).length < 4000000) {
    msgs[msgs.length - 1].content = [
      {type: 'image', source: {type: 'base64', media_type: 'image/jpeg', data: String(p.image)}},
      {type: 'text', text: question}];
  }
  var tools = HZ_TOOLS.filter(function(t) { return t.roles.indexOf(user.role) >= 0; })
                      .map(function(t) { return {name: t.name, description: t.description, input_schema: t.input_schema}; });
  var body = {model: HZ.MODEL, max_tokens: HZ.MAX_TOKENS, system: hzSystem_(user, hzBoard_(user, p.projectId)), tools: tools, messages: msgs};
  var actions = [], reply = '';
  for (var turn = 0; turn < HZ.TURNS; turn++) {
    var r = hzCall_(key, body);
    var content = r.content || [];
    reply = content.filter(function(c) { return c.type === 'text'; }).map(function(c) { return c.text; }).join('\n').trim();
    var uses = content.filter(function(c) { return c.type === 'tool_use'; });
    if (r.stop_reason !== 'tool_use' || !uses.length) break;
    body.messages.push({role: 'assistant', content: content});
    body.messages.push({role: 'user', content: uses.map(function(u) {
      var out;
      try { out = hzRun_(u.name, u.input || {}, user); } catch (e) { out = {ok: false, msg: e.message}; }
      try { logChange_({name: user.name + ' via Hazel'}, u.name, {description: out.msg}, out.ok ? {} : {error: out.msg}); } catch (logErr) {}
      actions.push(out);
      return {type: 'tool_result', tool_use_id: u.id, content: (out.ok ? 'OK. ' : 'FAILED. ') + out.msg, is_error: !out.ok};
    })});
  }
  try { logAsk_(user, question, reply, actions); } catch (e) {}
  if (!reply) reply = actions.length ? 'Done.' : 'I ran out of room on that one. Ask it a shorter way.';
  return {success: true, reply: reply, actions: actions, changed: actions.some(function(a) { return a.ok; })};
}

function logAsk_(user, q, a, actions) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName('ASKS');
  if (!sh) { sh = ss.insertSheet('ASKS'); sh.getRange(1, 1, 1, 5).setValues([['CreatedAt', 'By', 'Question', 'Answer', 'Actions']]); sh.setFrozenRows(1); }
  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, 5).setNumberFormat('@').setValues([[when, user.name, String(q).slice(0, 2000), String(a).slice(0, 4000),
    actions.map(function(x) { return (x.ok ? '' : 'FAILED ') + x.msg; }).join(' | ').slice(0, 2000)]]);
}

// ─── PHOTOS (2026-12-04) ─────────────────────────────────────
// Photos and short video on tasks and projects. The file goes in the project's
// own Drive folder (PROJECTS.Folder, the same folder Hazel files email into), so
// one job has one place for everything. Each upload gets a PHOTOS row.
//
// Upload is a POST because a photo blows the URL length the GET actions live
// under. The browser posts text/plain JSON so there is no CORS preflight.
//
// The folder is always chosen here from the project row, never from anything the
// client sends. Any valid token may upload. Only the owner may remove.
//
// Thumb holds a small JPEG (base64) made in the browser, so the app can show
// thumbnails to crew phones that are not signed in to Mac's Google account.
// It is never sent in getAppData_, only by getPhotos_, so app load stays light.
var PHOTO_HEAD = ['ID','ProjectID','TaskID','FileID','URL','Name','Mime','By','CreatedAt','Thumb'];
var PHOTO_MAX_BYTES = 30 * 1024 * 1024;

function doPost(e) {
  var out;
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var user = TOKENS[p.t];
    if (!user) out = {error: 'unauthorized'};
    else if (p.action === 'uploadPhoto') { out = uploadPhoto_(p, user); try { logChange_(user, 'uploadPhoto', {projectId: p.projectId, taskId: p.taskId, mime: p.mime}, out); } catch (logErr) {} }
    else if (p.action === 'askHazel') out = askHazel_(p, user);
    else out = {error: 'Unknown action: ' + p.action};
  } catch (err) {
    out = {error: err.message};
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// Run from the editor to (re)grant Drive. Google's consent screen can leave the
// Drive box unticked; uploads then fail with 'permission to call DriveApp'.
function checkDriveAccess() {
  Logger.log('Drive OK: ' + DriveApp.getRootFolder().getName());
}

function photosSheet_(ss) {
  var sh = ss.getSheetByName('PHOTOS');
  if (!sh) {
    sh = ss.insertSheet('PHOTOS');
    sh.getRange(1, 1, 1, PHOTO_HEAD.length).setValues([PHOTO_HEAD]);
    sh.setFrozenRows(1);
  }
  return sh;
}

// The project's Drive folder. Reads PROJECTS.Folder; if the row has none, makes
// a folder in Drive root named after the project and writes the URL back.
function projectFolder_(ss, projectId) {
  var sh = ss.getSheetByName('PROJECTS');
  var v = sh.getDataRange().getValues();
  var h = v[0];
  var iId = h.indexOf('ID'), iName = h.indexOf('Name'), iF = h.indexOf('Folder');
  if (iF < 0) { iF = h.length; sh.getRange(1, iF + 1).setValue('Folder'); }
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][iId]) !== String(projectId)) continue;
    var url = String(v[r][iF] || '');
    var m = url.match(/folders\/([A-Za-z0-9_-]+)/);
    if (m) return {folder: DriveApp.getFolderById(m[1]), name: String(v[r][iName])};
    var f = DriveApp.createFolder(String(v[r][iName] || projectId));
    sh.getRange(r + 1, iF + 1).setValue(f.getUrl());
    return {folder: f, name: String(v[r][iName])};
  }
  return null;
}

function uploadPhoto_(p, user) {
  if (!p.projectId) return {error: 'projectId required'};
  if (!p.data) return {error: 'no file'};
  var mime = String(p.mime || 'image/jpeg');
  if (!/^(image|video)\//.test(mime)) return {error: 'photos and video only'};
  var bytes = Utilities.base64Decode(p.data);
  if (bytes.length > PHOTO_MAX_BYTES) return {error: 'too big'};
  var thumb = String(p.thumb || '');
  if (thumb.length > 45000) thumb = ''; // a sheet cell holds 50,000 characters

  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var taskDesc = '';
  if (p.taskId) {
    var tv = ss.getSheetByName('TASKS').getDataRange().getValues();
    var tId = tv[0].indexOf('ID'), tProj = tv[0].indexOf('Project'), tDesc = tv[0].indexOf('Description');
    var found = false;
    for (var i = 1; i < tv.length; i++) {
      if (String(tv[i][tId]) === String(p.taskId)) {
        if (String(tv[i][tProj]) !== String(p.projectId)) return {error: 'task is on another project'};
        taskDesc = String(tv[i][tDesc] || ''); found = true; break;
      }
    }
    if (!found) return {error: 'task not found'};
  }
  var pf = projectFolder_(ss, p.projectId);
  if (!pf) return {error: 'project not found'};

  var ext = (mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov');
  var label = (taskDesc || p.note || pf.name).replace(/[\\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmmss');
  var name = stamp + ' ' + label + ' (' + user.name + ').' + ext;
  var file = pf.folder.createFile(Utilities.newBlob(bytes, mime, name));

  var id = uid_();
  var created = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var row = {ID: id, ProjectID: String(p.projectId), TaskID: String(p.taskId || ''), FileID: file.getId(),
             URL: file.getUrl(), Name: name, Mime: mime, By: user.name, CreatedAt: created, Thumb: thumb};
  var lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    var sh = photosSheet_(ss);
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    PHOTO_HEAD.forEach(function(k) { if (head.indexOf(k) < 0) { head.push(k); sh.getRange(1, head.length).setValue(k); } });
    var vals = head.map(function(k) { return row[k] === undefined ? '' : row[k]; });
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, vals.length).setNumberFormat('@').setValues([vals]);
  } finally {
    lock.releaseLock();
  }
  delete row.FileID;
  return {success: true, photo: row};
}

// Project detail asks with projectId only and gets every photo on the job,
// task photos included. Task detail adds taskId and gets that task's only.
function getPhotos_(projectId, taskId) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName('PHOTOS');
  if (!sh) return {photos: []};
  var list = readTab_(ss, 'PHOTOS').filter(function(x) {
    if (String(x.ProjectID) !== String(projectId)) return false;
    return taskId ? String(x.TaskID) === String(taskId) : true;
  }).map(function(x) {
    return {ID: String(x.ID), ProjectID: String(x.ProjectID), TaskID: String(x.TaskID || ''), URL: String(x.URL || ''),
            Name: String(x.Name || ''), Mime: String(x.Mime || ''), By: String(x.By || ''),
            CreatedAt: plainCell_(x.CreatedAt), Thumb: String(x.Thumb || '')};
  });
  list.sort(function(a, b) { return b.CreatedAt.localeCompare(a.CreatedAt); });
  return {photos: list};
}

// Full-size image, served through the API so crew phones can see it without a
// Google sign-in. Images only; photos are already shrunk to ~1600px on upload.
function getPhoto_(id) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var hit = readTab_(ss, 'PHOTOS').filter(function(x) { return String(x.ID) === String(id); })[0];
  if (!hit) return {error: 'not found'};
  if (!/^image\//.test(String(hit.Mime))) return {error: 'not an image', url: String(hit.URL)};
  var blob = DriveApp.getFileById(String(hit.FileID)).getBlob();
  if (blob.getBytes().length > 8 * 1024 * 1024) return {error: 'too big to preview', url: String(hit.URL)};
  return {mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes())};
}

// Owner only. The row is archived to PHOTOS_ARCHIVE and the file goes to Drive
// trash, which Google keeps for 30 days. Nothing is hard-deleted.
function deletePhoto_(id, user) {
  if (!user || user.role !== 'owner') return {error: 'owner only'};
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName('PHOTOS');
  if (!sh) return {error: 'not found'};
  var v = sh.getDataRange().getValues();
  var iId = v[0].indexOf('ID'), iF = v[0].indexOf('FileID');
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][iId]) !== String(id)) continue;
    archiveRow_(ss, 'PHOTOS_ARCHIVE', v[0], v[r], 'Removed in app');
    try { DriveApp.getFileById(String(v[r][iF])).setTrashed(true); } catch (e) {}
    sh.deleteRow(r + 1);
    return {success: true};
  }
  return {error: 'not found'};
}

// ─── AUTH ────────────────────────────────────────────────────
function getSessionUser_() {
  var USERS = {
    'REDACTED_OWNER_EMAIL':       { name: 'Mac',      role: 'owner' },
    'REDACTED_CREW_EMAIL_1':{ name: 'Christian', role: 'crew'  },
    'REDACTED_CREW_EMAIL_2': { name: 'Mitchell',  role: 'crew'  },
  };
  var email = Session.getActiveUser().getEmail();
  var u = USERS[email];
  if (!u) return null;
  return { email: email, name: u.name, role: u.role };
}

// ─── DATA LOAD ───────────────────────────────────────────────
function getAppData_(user) {
  var ss       = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var projects = readTab_(ss, 'PROJECTS');
  var tasks    = readTab_(ss, 'TASKS');
  var shopping = readTab_(ss, 'SHOPPING');
  var schedule = readTab_(ss, 'SCHEDULE').map(normSched_);
  var people   = (user.role === 'owner') ? readTab_(ss, 'PEOPLE') : [];
  var voiceInbox = (user.role === 'owner')
    ? readTab_(ss, 'VOICE_INBOX').filter(function(v){ return v.Status === 'PENDING'; })
    : [];
  var tasksArchive = (user.role === 'owner')
    ? readTab_(ss, 'TASKS_ARCHIVE').sort(function(a, b){ return String(b.DeletedAt || '').localeCompare(String(a.DeletedAt || '')); }).slice(0, 30)
    : [];
  var personal = [], ideas = [];
  if (user.role === 'owner') {
    personal = readTab_(ss, 'MAC_PERSONAL').map(function(r) {
      // Slot/Days/Active/LastDone drive the wake-relative day plan. They live
      // only in the sheet - the app reads them and only writes LastDone.
      // Active defaults TRUE when blank so existing rows never silently vanish.
      return { id: String(r.ID), description: String(r.Description), done: String(r.Done).toUpperCase() === 'TRUE',
               category: String(r.Category || 'daily'), createdAt: String(r.CreatedAt || ''),
               slot: plainCell_(r.Slot), days: plainCell_(r.Days),
               active: String(r.Active === undefined || r.Active === null || r.Active === '' ? 'TRUE' : r.Active).toUpperCase() !== 'FALSE',
               lastDone: plainCell_(r.LastDone) };
    });
    ideas = readTab_(ss, 'MAC_IDEAS').map(function(r) {
      // Body holds the full idea text and Link an optional Drive doc, so an idea
      // tile can open into something readable instead of being a bare title.
      // Both live only in the sheet - saveIdeas carries them through, because the
      // app does not send them when it archives or reorders an idea.
      return { id: String(r.ID), text: String(r.Text), category: String(r.Category || 'Film'),
               createdAt: String(r.CreatedAt || ''), body: plainCell_(r.Body), link: plainCell_(r.Link) };
    });
  }
  // Today holds a YYYY-MM-DD date, not a flag, so a task marked for today stops
  // being today tomorrow with nothing to reset and no nightly trigger to miss -
  // the same reasoning as LastDone on the rhythm rows. Normalized here because
  // Sheets hands back a Date object if the column ever loses its '@' format.
  tasks.forEach(function(t) { t.Today = plainCell_(t.Today); });
  // Budget and Actual are owner-only, and they are removed from the DATA rather
  // than hidden in the UI. That distinction matters here: the token is the only
  // security on this app and the exec URL is already public in index.html, so
  // anything left in the payload can be read by opening the API directly. Hiding
  // a field in the frontend hides it from nobody. Mac decided 2026-11-03 that
  // crew see every project field except the money.
  if (user.role !== 'owner') {
    projects = projects.map(function(p) {
      var o = {};
      for (var k in p) { if (k !== 'Budget' && k !== 'Actual') o[k] = p[k]; }
      return o;
    });
  }
  // Per-person task view: everyone except the owner sees only their own tasks.
  // Crew also see tasks assigned to the generic "Crew". Tracy (work) sees only her own.
  if (user.role !== 'owner') {
    tasks = tasks.filter(function(t){
      return t.AssignedTo === user.name || (user.role === 'crew' && t.AssignedTo === 'Crew');
    });
  }
  // Mac's Google Calendar, owner only. Wrapped so a Calendar hiccup can never
  // stop the app from loading.
  var calendar = [];
  if (user.role === 'owner') { try { calendar = calendarEvents_(CAL_DAYS); } catch (e) { calendar = [{error: String(e.message)}]; } }
  // Mac's AREAS strip, owner only. Left out of the crew payload entirely (it names
  // personal areas), and wrapped so a bad AREAS tab can never stop the app loading.
  var areas = [];
  if (user.role === 'owner') { try { areas = readAreas_(ss); } catch (e) { areas = []; } }
  // Open questions from Mac's chats, owner only, same wrapping.
  var waiting = {items: [], hazel: ''};
  if (user.role === 'owner') { try { waiting = readWaiting_(ss); } catch (e) {} }
  return { user: user, projects: projects, tasks: tasks, shopping: shopping, schedule: schedule, personal: personal, ideas: ideas, people: people, voiceInbox: voiceInbox, tasksArchive: tasksArchive, trades: TRADES, calendar: calendar, areas: areas, waiting: waiting.items, hazelLink: waiting.hazel };
}

// Normalize schedule row: Sheets may auto-convert dates/times to Date objects
function normSched_(r) {
  function dstr(v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    return String(v || '');
  }
  function tstr(v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, Session.getScriptTimeZone(), 'h:mm a');
    return String(v || '');
  }
  return {
    ID: String(r.ID), Date: dstr(r.Date), Person: String(r.Person || ''),
    StartTime: tstr(r.StartTime), EndTime: tstr(r.EndTime),
    Location: String(r.Location || ''), Project: String(r.Project || ''),
    Notes: String(r.Notes || ''), Status: String(r.Status || 'PLANNED')
  };
}

// ─── SCHEDULE ────────────────────────────────────────────────
// f: { date, person, startTime, endTime, location, project, notes, status }
// SCHEDULE cols: 1 ID, 2 Date, 3 Person, 4 StartTime, 5 EndTime, 6 Location, 7 Project, 8 Notes, 9 Status
function updateScheduleEntry(id, f) {
  f = f || {};
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('SCHEDULE');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 1, 1, 9).setNumberFormat('@'); // keep dates/times as plain text
      function has(x){ return x !== undefined && x !== null; }
      if (has(f.date)      && f.date   !== '') sheet.getRange(i+1, 2).setValue(f.date);
      if (has(f.person)    && f.person !== '') sheet.getRange(i+1, 3).setValue(f.person);
      if (has(f.startTime))                    sheet.getRange(i+1, 4).setValue(f.startTime);
      if (has(f.endTime))                      sheet.getRange(i+1, 5).setValue(f.endTime);
      if (has(f.location))                     sheet.getRange(i+1, 6).setValue(f.location);
      if (has(f.project))                      sheet.getRange(i+1, 7).setValue(f.project);
      if (has(f.notes))                        sheet.getRange(i+1, 8).setValue(f.notes);
      if (has(f.status)    && f.status !== '') sheet.getRange(i+1, 9).setValue(f.status);
      return {success:true};
    }
  }
  return {error:'not found'};
}

function addScheduleEntry(s) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('SCHEDULE');
  var id = uid_();
  var row = sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, 9).setNumberFormat('@');
  sheet.getRange(row, 1, 1, 9).setValues([[id, s.date, s.person, s.startTime||'', s.endTime||'', s.location||'', s.project||'', s.notes||'', 'PLANNED']]);
  return {success:true, id:id};
}

function deleteScheduleEntry(id, reason) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sheet = ss.getSheetByName('SCHEDULE');
  var v = sheet.getDataRange().getValues();
  var header = v[0];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      archiveRow_(ss, 'SCHEDULE_ARCHIVE', header, v[i], reason || '');
      sheet.deleteRow(i+1);
      return {success:true};
    }
  }
  return {error:'not found'};
}

// ─── PROJECTS ────────────────────────────────────────────────
function addProject(p, user) {
  // The Add Project button has been owner-gated in the UI since the 11-03
  // crew-projects change, but the action itself never was. Closing that here.
  if (!user || user.role !== 'owner') return {error:'owner only'};
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('PROJECTS');
  var id = p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
  sheet.appendRow([id, p.name, p.status||'NEW', p.client||'', p.location||'', p.color||'#2a5a8c', p.budget||'', 0, p.permitNum||'', '', '', '0%']);
  return {success:true, id:id};
}

// ─── TASKS ───────────────────────────────────────────────────
function addTask(task) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var id = uid_();
  sheet.appendRow([id, task.project, task.trade||'General', task.description, task.assignedTo, task.priority, task.status||'NEW', task.actionItem||'', task.notes||'', task.vendor||'', task.source||'App', today_()]);
  return {success:true, id:id};
}

function updateTaskStatus(id, status) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  // CompletedAt (added 2026-09-15): stamped when a task goes DONE, cleared when it is
  // reopened. Feeds the monthly archive sweep. Column is created on first use.
  var doneCol = v[0].indexOf('CompletedAt');
  if (doneCol < 0) { doneCol = v[0].length; sheet.getRange(1, doneCol+1).setValue('CompletedAt'); }
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 7).setValue(status);
      if (status === 'DONE') {
        if (!v[i][doneCol]) sheet.getRange(i+1, doneCol+1).setNumberFormat('@').setValue(today_());
      } else {
        sheet.getRange(i+1, doneCol+1).setValue('');
      }
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Monthly archive sweep (owner only). Moves DONE tasks whose CompletedAt is older
// than `days` (default 30) to TASKS_ARCHIVE via archiveRow_, so every field is kept
// and the row stays readable/restorable. Rows with no CompletedAt are left in place
// and counted in skippedNoDate. Nothing is hard-deleted.
//   curl -sSL -G "$EXEC" --data-urlencode t=$TOKEN --data-urlencode action=archiveDoneTasks --data-urlencode days=30
function archiveDoneTasks(days, user) {
  if (!user || user.role !== 'owner') return {error:'owner only'};
  days = parseInt(days, 10) || 30;
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sheet = ss.getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  var header = v[0];
  var doneCol = header.indexOf('CompletedAt');
  if (doneCol < 0) return {error:'no CompletedAt column yet'};
  var cutoff = new Date(); cutoff.setDate(cutoff.getDate() - days);
  var moved = 0, skipped = 0;
  for (var i = v.length - 1; i >= 1; i--) { // bottom-up so deletes never shift unprocessed rows
    if (String(v[i][6]) !== 'DONE') continue;
    var stamp = v[i][doneCol];
    if (!stamp) { skipped++; continue; }
    var when = (stamp instanceof Date) ? stamp : new Date(String(stamp));
    if (isNaN(when.getTime()) || when > cutoff) continue;
    var label = (stamp instanceof Date) ? Utilities.formatDate(stamp, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(stamp);
    archiveRow_(ss, 'TASKS_ARCHIVE', header, v[i], 'Archive sweep: DONE ' + days + '+ days (completed ' + label + ')');
    sheet.deleteRow(i+1);
    moved++;
  }
  return {success:true, moved:moved, skippedNoDate:skipped, days:days};
}


// Mark a task for today, or clear the mark. An 'on' param of anything but
// 'false', '0' or empty writes today's date into the Today column; those three
// clear it.
//
// It stores a DATE, not TRUE/FALSE, on purpose. A boolean would need something
// to come along and reset it overnight, which is exactly the trap roadmap #2
// fell into. A date simply stops matching tomorrow. Column is created on first
// use, same as CompletedAt, so this is safe to deploy before the column exists.
function updateTaskToday(id, on) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  var col = v[0].indexOf('Today');
  if (col < 0) { col = v[0].length; sheet.getRange(1, col+1).setValue('Today'); }
  var off = (on === false || String(on) === 'false' || String(on) === '0' || String(on) === '');
  var want = off ? '' : today_();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, col+1).setNumberFormat('@').setValue(want);
      return {success:true, today:want};
    }
  }
  return {error:'not found'};
}

// Set a task's Priority (col 6). Enum is exact-case: HIGH / MEDIUM / LOW.
function updateTaskPriority(id, priority) {
  var ok = ['HIGH','MEDIUM','LOW'];
  if (ok.indexOf(String(priority)) < 0) return {error:'bad priority: ' + priority};
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 6).setValue(priority);
      return {success:true};
    }
  }
  return {error:'not found'};
}

function updateTaskNotes(id, notes) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 9).setValue(notes);
      return {success:true};
    }
  }
  return {error:'not found'};
}

function updateTaskDescription(id, description) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 4).setValue(description); // col 4 = Description
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Delete a task, but archive the full row to TASKS_ARCHIVE first (with date + reason)
// so nothing is ever truly lost. Archive tabs are sheet-only; the app never reads them.
function deleteTask(id, reason) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sheet = ss.getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  var header = v[0];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      archiveRow_(ss, 'TASKS_ARCHIVE', header, v[i], reason);
      sheet.deleteRow(i+1);
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Restore a task from TASKS_ARCHIVE back into TASKS, then remove the archive row.
function restoreTask(id) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var arch = ss.getSheetByName('TASKS_ARCHIVE');
  if (!arch) return {error:'no archive'};
  var av = arch.getDataRange().getValues();
  var tasks = ss.getSheetByName('TASKS');
  var taskCols = tasks.getLastColumn();
  for (var i = 1; i < av.length; i++) {
    if (String(av[i][0]) === String(id)) {
      var original = av[i].slice(0, taskCols); // drop the trailing DeletedAt/DeletedReason
      tasks.appendRow(original);
      arch.deleteRow(i+1);
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Append a deleted row to an archive tab, creating it (with headers) on first use.
// Archive columns = the source tab's headers + DeletedAt + DeletedReason.
function archiveRow_(ss, archiveName, sourceHeader, rowValues, reason) {
  var arch = ss.getSheetByName(archiveName);
  if (!arch) {
    arch = ss.insertSheet(archiveName);
    arch.appendRow(sourceHeader.concat(['DeletedAt', 'DeletedReason']));
    arch.setFrozenRows(1);
  }
  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var out = rowValues.slice();
  while (out.length < sourceHeader.length) out.push('');
  out = out.concat([when, reason || '']);
  var r = arch.getLastRow() + 1;
  arch.getRange(r, 1, 1, out.length).setNumberFormat('@'); // preserve values as text
  arch.getRange(r, 1, 1, out.length).setValues([out]);
}

// ─── SHOPPING ────────────────────────────────────────────────
function addShoppingItem(item) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('SHOPPING');
  var id = uid_();
  sheet.appendRow([id, item.project, item.trade||'General', item.material||item.description, item.qty||1, item.unitCost||'', item.vendor||'TBD', 'NEEDED', item.actionItem||'', item.notes||'', item.source||'App', today_()]);
  return {success:true, id:id};
}

function toggleShoppingStatus(id) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('SHOPPING');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 8).setValue(v[i][7] === 'BOUGHT' ? 'NEEDED' : 'BOUGHT');
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Field-by-field material edit. Columns are looked up from the header rather
// than hardcoded, so inserting a column in SHOPPING cannot silently write the
// wrong cell. Only the fields actually sent get written, so a partial call
// never blanks the rest of the row.
function updateShoppingItem(id, f) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('SHOPPING');
  var v = sheet.getDataRange().getValues();
  var header = v[0].map(function(h){ return String(h); });
  var map = {
    material: 'Material', project: 'Project', trade: 'Trade',
    qty: 'Qty', unitCost: 'UnitCost', vendor: 'Vendor', notes: 'Notes'
  };
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) !== String(id)) continue;
    var wrote = [];
    for (var k in map) {
      if (f[k] === undefined || f[k] === null) continue;
      var col = header.indexOf(map[k]);
      if (col < 0) continue;                       // column not in this sheet
      var val = f[k];
      // Qty and UnitCost live as numbers in the sheet. Keep them that way when
      // they parse, so the Actual rollups and any formula still add up.
      if ((k === 'qty' || k === 'unitCost') && val !== '' && !isNaN(Number(val))) val = Number(val);
      sheet.getRange(i+1, col+1).setValue(val);
      wrote.push(map[k]);
    }
    return {success:true, wrote:wrote};
  }
  return {error:'not found'};
}

// ─── PROJECTS (edit + delete) ────────────────────────────────
// Same archive-then-remove shape as deleteTask. Nothing is hard-deleted.
// Tasks and materials are deliberately NOT cascaded: their rows stay in TASKS
// and SHOPPING so no work history disappears with the project row.
function deleteProject(id, reason, user) {
  // Gated here, not in the UI. The token is the only security and the exec URL
  // is public in index.html, so a crew token could post this action directly.
  if (!user || user.role !== 'owner') return {error:'owner only'};
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sheet = ss.getSheetByName('PROJECTS');
  var v = sheet.getDataRange().getValues();
  var header = v[0];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      archiveRow_(ss, 'PROJECTS_ARCHIVE', header, v[i], reason);
      sheet.deleteRow(i+1);
      return {success:true};
    }
  }
  return {error:'not found'};
}

// Set any PROJECTS field by header name. This is what finally makes
// Jurisdiction editable from the app, and what a per-project "keep visible"
// pin would hang off later.
function updateProject(id, f, user) {
  // Owner only for the same reason as deleteProject, and more so: Budget and
  // Actual are stripped from the crew payload entirely, so a crew token must
  // not be able to write the figures it is not even allowed to read.
  if (!user || user.role !== 'owner') return {error:'owner only'};
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('PROJECTS');
  var v = sheet.getDataRange().getValues();
  var header = v[0].map(function(h){ return String(h); });
  var map = {
    name: 'Name', status: 'Status', client: 'Client', location: 'Location',
    color: 'Color', budget: 'Budget', actual: 'Actual', permitNum: 'PermitNum',
    jurisdiction: 'Jurisdiction', inspectionsReq: 'InspectionsReq',
    percentComplete: 'PercentComplete'
  };
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) !== String(id)) continue;
    var wrote = [];
    for (var k in map) {
      if (f[k] === undefined || f[k] === null) continue;
      var col = header.indexOf(map[k]);
      if (col < 0) continue;
      var val = f[k];
      if ((k === 'budget' || k === 'actual') && val !== '' && !isNaN(Number(val))) val = Number(val);
      sheet.getRange(i+1, col+1).setValue(val);
      wrote.push(map[k]);
    }
    return {success:true, wrote:wrote};
  }
  return {error:'not found'};
}

// ─── PERSONAL ────────────────────────────────────────────────
// Whole-tab rewrite. Two hardenings after the 2026-09-02 corruption (41 rows,
// 14 distinct ids, 3 rows lost): take a document lock so concurrent toggles
// cannot interleave, and write the block in ONE setValues call instead of
// clearContents + N appendRow (appendRow races against a concurrent clear).
function savePersonalItems(items) {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return {error:'busy, try again'};
  try {
    var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('MAC_PERSONAL');
    // Columns 6-9 (Slot, Days, Active, LastDone) are the day plan. This function
    // clears the whole tab and rewrites it, and the app does not send those four
    // on an ordinary checkbox tap - so read them first and carry them through,
    // or one tap would blank the entire plan. Payload wins when it supplies a
    // value, which is how the app writes LastDone.
    var prev = {}, cur = sheet.getDataRange().getValues();
    for (var r = 1; r < cur.length; r++) {
      var k = String(cur[r][0]).trim();
      if (k) prev[k] = { slot: cur[r][5], days: cur[r][6], active: cur[r][7], lastDone: cur[r][8] };
    }
    // Dedupe by id, last write wins - defence in depth against a bad payload.
    var seen = {}, clean = [];
    items.forEach(function(i) {
      if (!i || !i.id) return;
      var key = String(i.id);
      if (seen[key] === undefined) { seen[key] = clean.length; clean.push(i); }
      else { clean[seen[key]] = i; }
    });
    var rows = [['ID','Description','Done','Category','CreatedAt','Slot','Days','Active','LastDone']];
    clean.forEach(function(i) {
      var p = prev[String(i.id)] || {};
      rows.push([i.id, i.description, i.done ? 'TRUE' : 'FALSE', i.category||'daily', i.createdAt||today_(),
                 plainCell_(keep_(i.slot, p.slot)),
                 plainCell_(keep_(i.days, p.days)),
                 activeCell_(keep_(i.active, p.active)),
                 plainCell_(keep_(i.lastDone, p.lastDone))]);
    });
    sheet.clearContents();
    // Plain-text format on the plan columns so Sheets cannot turn a slot number
    // or a LastDone date into something else, same reason SCHEDULE uses '@'.
    sheet.getRange(1, 6, Math.max(rows.length, 2), 4).setNumberFormat('@');
    sheet.getRange(1, 1, rows.length, 9).setValues(rows);
    SpreadsheetApp.flush();
    return {success:true, rows: clean.length};
  } finally {
    lock.releaseLock();
  }
}

// ─── IDEAS ───────────────────────────────────────────────────
// Hardened 2026-11-03 to the same shape as savePersonalItems: one document lock
// and one setValues, instead of clearContents followed by a row-at-a-time
// append. That old shape is what corrupted MAC_PERSONAL three times - two
// writes landing together against a half-cleared sheet - and it was only ever
// safe here because ideas were written rarely. The 11-02 archive feature
// changed that, since archiving an idea is now a write.
//
// Body and Link live only in the sheet. The app does not send them when it
// archives or reorders an idea, so they are read first and carried through, or
// one archive tap would wipe every idea's text.
function saveIdeas(ideas) {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return {error:'busy, try again'};
  try {
    var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('MAC_IDEAS');
    var cur = sheet.getDataRange().getValues();
    var hdr = cur.length ? cur[0] : [];
    var bi = hdr.indexOf('Body'), li = hdr.indexOf('Link');
    var prev = {};
    for (var r = 1; r < cur.length; r++) {
      var k = String(cur[r][0]).trim();
      if (k) prev[k] = { body: bi >= 0 ? cur[r][bi] : '', link: li >= 0 ? cur[r][li] : '' };
    }
    // Dedupe by id, last write wins - defence in depth against a bad payload.
    var seen = {}, clean = [];
    ideas.forEach(function(i) {
      if (!i || !i.id) return;
      var key = String(i.id);
      if (seen[key] === undefined) { seen[key] = clean.length; clean.push(i); }
      else { clean[seen[key]] = i; }
    });
    var rows = [['ID','Text','Category','CreatedAt','Body','Link']];
    clean.forEach(function(i) {
      var p = prev[String(i.id)] || {};
      rows.push([i.id, i.text, i.category||'Film', i.createdAt||today_(),
                 plainCell_(keep_(i.body, p.body)),
                 plainCell_(keep_(i.link, p.link))]);
    });
    sheet.clearContents();
    sheet.getRange(1, 5, Math.max(rows.length, 2), 2).setNumberFormat('@');
    sheet.getRange(1, 1, rows.length, 6).setValues(rows);
    SpreadsheetApp.flush();
    return {success:true, rows: clean.length};
  } finally {
    lock.releaseLock();
  }
}

// ─── PEOPLE ──────────────────────────────────────────────────
function addPerson(person) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('PEOPLE');
  var id = uid_();
  // col 10 = Type (Crew/Sub/Vendor/Client/Contact). Default Contact = not assignable.
  sheet.appendRow([id, person.name, person.role||'', person.email||'', person.phone||'', today_(), person.note||'', person.nextAction||'', person.project||'', person.type||'Contact']);
  return {success:true, id:id};
}

// Set a person's Type (assignability) and optionally their Role/trade.
function updatePersonType(id, type, role) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('PEOPLE');
  var v = sheet.getDataRange().getValues();
  var typeCol = v[0].indexOf('Type');
  if (typeCol < 0) { typeCol = v[0].length; sheet.getRange(1, typeCol+1).setValue('Type'); }
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      if (type !== undefined && type !== null && type !== '') sheet.getRange(i+1, typeCol+1).setValue(type);
      if (role !== undefined && role !== null && role !== '') sheet.getRange(i+1, 3).setValue(role); // col 3 = Role
      return {success:true};
    }
  }
  return {error:'not found'};
}

function updateTaskAssignee(id, who) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('TASKS');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 5).setValue(who); // col 5 = AssignedTo
      return {success:true};
    }
  }
  return {error:'not found'};
}

function updateLastContact(id, note, nextAction) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('PEOPLE');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 6).setValue(today_());
      sheet.getRange(i+1, 7).setValue(note);
      if (nextAction) sheet.getRange(i+1, 8).setValue(nextAction);
      return {success:true};
    }
  }
  return {error:'not found'};
}

// ─── VOICE INBOX ─────────────────────────────────────────────
function addVoiceEntry(raw) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('VOICE_INBOX');
  var id  = uid_();
  var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  sheet.appendRow([id, raw, '', '', 'App', now, 'PENDING']);
  return {success:true, id:id};
}

function processVoiceEntry(id) {
  var sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('VOICE_INBOX');
  var v = sheet.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(id)) {
      sheet.getRange(i+1, 7).setValue('PROCESSED');
      return {success:true};
    }
  }
  return {error:'not found'};
}

// ─── HELPERS ─────────────────────────────────────────────────
// Sheets hands back a Date object for anything it decided was a date, which is
// why these exist: the day plan must survive a round trip as plain strings.
function plainCell_(v) {
  if (v === undefined || v === null) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(v).trim();
}
// Payload value wins; fall back to what the sheet already held. Boolean false
// and the number 0 are real values and must not fall through.
function keep_(a, b) {
  if (a === undefined || a === null || a === '') return (b === undefined || b === null) ? '' : b;
  return a;
}
function activeCell_(v) {
  if (v === undefined || v === null || v === '') return 'TRUE';
  return String(v).toUpperCase() === 'FALSE' || v === false ? 'FALSE' : 'TRUE';
}

function readTab_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  var headers = data[0], rows = [];
  for (var i = 1; i < data.length; i++) {
    var id = data[i][0];
    if (id === null || id === undefined || String(id).trim() === '') continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[String(headers[j]).trim()] = data[i][j];
    }
    rows.push(obj);
  }
  return rows;
}

function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function uid_() {
  return Utilities.getUuid();
}
