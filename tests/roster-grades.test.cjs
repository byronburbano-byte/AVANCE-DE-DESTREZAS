const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { test } = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const rules = require('../database.rules.json').rules.ccnn.$sala;

function section(start, end) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, start);
  return html.slice(first, last);
}

const courseCode = section('const CURSOS=', '\n');
const groupCode = section('const englishBands=', 'const courseLabel=');
const projection = section('function sharedRosterProjection(', 'let projectingRoster=');
const year = '2026-2027';
const legacyYear = '2025-2026';
const email = uid => uid + '@hopeacademy.edu.ec';

function rosterContext() {
  const ctx = vm.createContext({ vals: value => Object.values(value || {}), DEFAULT_ANIO: year, S: { asg: [] } });
  vm.runInContext(courseCode + '\n' + groupCode + projection + section('function groupMutation(', 'function openLearningGroup('), ctx);
  return ctx;
}

function snapshot(value) {
  return {
    child: key => snapshot(value?.[key]),
    exists: () => value != null,
    val: () => value ?? null,
    isString: () => typeof value === 'string'
  };
}

function rule(expression, { uid, mail = email(uid), room, course, schoolYear = year, value }) {
  const javascript = expression.replace('auth.token.email.matches(', 'matches(auth.token.email,');
  return Function('auth', 'root', '$sala', '$uid', '$year', '$course', 'newData', 'matches', 'return ' + javascript)(
    { uid, token: { email: mail, email_verified: true, firebase: { sign_in_provider: 'google.com' } } },
    snapshot({ ccnn: { school: room } }), 'school', uid, schoolYear, course, snapshot(value),
    (mail, regex) => regex.test(mail)
  );
}

test('all 15 courses share one institutional roster and enforce the live teacher assignment', () => {
  const ctx = rosterContext();
  const courses = vm.runInContext('CURSOS', ctx);
  assert.equal(courses.length, 15);
  const room = { asg: {}, students: {}, rosterAccess: {}, rosterLegacyYear: legacyYear };
  for (const [index, course] of courses.entries()) {
    room.students['student' + index] = { id: 'student' + index, curso: course, nombre: 'Student ' + index, anio: year };
    for (const prefix of ['math', 'science']) {
      const uid = prefix + index;
      room.asg[uid] = { id: uid, curso: course, anio: year, email: email(uid), ownerUid: uid };
    }
  }
  room.students.old = { id: 'old', curso: courses[0], nombre: 'Legacy student' };
  const before = JSON.stringify(room.students);
  const published = vm.runInContext('sharedRosterProjection', ctx)(room, year);
  assert.equal(JSON.stringify(room.students), before);
  assert.deepEqual(Object.keys(published[legacyYear][courses[0]]), ['old']);
  for (const [index, course] of courses.entries()) {
    assert.deepEqual(Object.keys(published[year][course]), ['student' + index]);
    for (const prefix of ['math', 'science']) {
      const uid = prefix + index;
      const args = { uid, room, course, value: uid };
      const grant = rules.rosterAccess.$uid.$year.$course['.write'];
      const read = rules.courseRosters.$year.$course['.read'];
      assert(rule(grant, args));
      assert(!rule(grant, { ...args, schoolYear: legacyYear }));
      assert(!rule(grant, { ...args, value: (prefix === 'math' ? 'science' : 'math') + index }));
      assert(!rule(grant, { ...args, course: courses[(index + 1) % courses.length] }));
      room.rosterAccess[uid] = { [year]: { [course]: uid } };
      assert(rule(read, args));
      assert(!rule(read, { ...args, uid: 'foreign' }));
      const assignment = room.asg[uid];
      delete room.asg[uid];
      assert(!rule(read, args));
      room.asg[uid] = assignment;
    }
  }
});

test('all three English blocks preserve academic courses and reject cross-year members', () => {
  const ctx = rosterContext();
  const bands = vm.runInContext('englishBands', ctx);
  const mutation = vm.runInContext('groupMutation', ctx);
  for (const [band, data] of Object.entries(bands)) {
    const students = Object.fromEntries(data.courses.map((curso, i) => ['s' + i, { id: 's' + i, curso, nombre: 'Student ' + i, anio: year }]));
    students.old = { id: 'old', curso: data.courses[0], nombre: 'Previous year', anio: legacyYear };
    const definition = { id: 'intermediate', curso: 'grp_' + band + '_engi', anio: year, band, materia: 'engi',
      modalidad: 'multinivel', cursos: Object.fromEntries(data.courses.map(c => [c, true])) };
    const ids = Object.keys(students).filter(id => id !== 'old');
    const room = { students, asg: {} };
    const created = mutation(room, definition, ids, false);
    assert.equal(Object.values(created.asg.intermediate.members).map(s => s.curso).join(','), data.courses.join(','));
    assert.equal(mutation(room, definition, [...ids, 'old'], false), undefined);
    const advanced = { ...definition, id: 'advanced', materia: 'enga', curso: 'grp_' + band + '_enga' };
    assert.equal(mutation(created, advanced, [ids[0]], false), undefined);
    const moved = mutation(created, advanced, [ids[0]], true);
    assert(!moved.asg.intermediate.members[ids[0]]);
    assert.equal(moved.asg.advanced.members[ids[0]].curso, data.courses[0]);
  }
});

test('roster status distinguishes offline, denied, pending and confirmed empty', () => {
  const ctx = vm.createContext({ Cloud: { connected: false, me: {role:'docente'} }, S: { asg: [{anio:year,curso:'course'}], rosterStates: {} } });
  vm.runInContext(section('function rosterMessage(', 'function examStudents('), ctx);
  const label = vm.runInContext('rosterMessage', ctx);
  assert.match(label('course', year), /Sin conexi/);
  ctx.Cloud.connected = true;
  assert.match(label('course', year), /Cargando/);
  ctx.S.rosterReady = true;
  assert.equal(label('course', year), '');
  ctx.S.rosterStates[year + '/course'] = 'denied';
  assert.match(label('course', year), /deneg/);
});

test('grades remain isolated across concurrent saves, reload and denied writes', async () => {
  const q = { id: 'q', max: .9, skills: [{ code: 'M.5.1.38', max: .45 }, { code: 'M.5.1.39', max: .45 }] };
  const db = {}, storage = new Map(), events = [];
  function login(uid, id) {
    const e = { id, docente: uid, anio: year, curso: '3ro BGU', preguntas: [q], notas: structuredClone(db[id] || {}) };
    const Cloud = { uid, mode:'online', ws: 'room', cfg: { projectId: 'test' }, connected: true, me: { role: 'docente' } };
    const ctx = vm.createContext({
      window:{addEventListener(){}},crypto:{randomUUID:()=>uid},setTimeout(){},clearTimeout(){},Cloud, sessionEpoch: 1, S: { exams: [e] }, X: { id, d: structuredClone(e) }, q, cloneE: structuredClone,
      $: () => ({}), canGrade: () => true, assignmentFor: () => ({ id }), examStudents: () => [{ id: 's0' }, { id: 's1' }],
      localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
      syncKeys: () => ({}), examKeys: () => [], toast: type => events.push(type),
      push: async paths => {
        await new Promise(resolve => setImmediate(resolve));
        if (ctx.reject) return false;
        for (const [path, value] of Object.entries(paths)) {
          if(!path.includes('/notas/'))continue;
          const [, exam, , sid, qid] = path.split('/');
          const grades = ((db[exam] ??= {})[sid] ??= {});
          if (value === null) delete grades[qid];
          else grades[qid] = value;
        }
        return true;
      }
    });
    const run = script => vm.runInContext(script, ctx);
    run(section('const num=', '\n') + '\n' + section('const pointScale=', 'const questionColumns') + section('let savingGrades=', 'function mergeBackupGrades'));
    const stage = (sid, value) => run('stageGrades([{sid:' + JSON.stringify(sid) + ',column:{q},value:' + JSON.stringify(value) + '}])');
    return { ctx, run, stage };
  }
  const first = login('first', 'math'), second = login('second', 'chemistry');
  first.stage('s0', '0,90');
  second.stage('s0', '0');
  const saving = Promise.all([first.run('savePendingGrades()'), second.run('savePendingGrades()')]);
  assert.deepEqual(events, []);
  assert.deepEqual(await saving, [true, true]);
  assert.equal(db.math.s0.q, .9);
  assert.equal(db.chemistry.s0.q, 0);
  assert.equal(db.chemistry.s1, undefined);
  assert(first.run('q.skills.every(s=>skillScore({q:.9},q,s)===.45&&skillScore({q:.45},q,s)===.225)'));
  first.stage('s1', '.45');
  first.ctx.Cloud.connected = false;
  assert.equal(await first.run('savePendingGrades()'), false);
  assert.equal(login('second', 'math').run('Object.keys(gradeDraft(X.id)).length'), 0);
  assert.equal(login('first', 'chemistry').run('Object.keys(gradeDraft(X.id)).length'), 0);
  const reloaded = login('first', 'math');
  assert.equal(reloaded.run('gradeDraft(X.id)["s1|q"]'), '.45');
  reloaded.ctx.reject = true;
  assert.equal(await reloaded.run('savePendingGrades()'), false);
  assert.equal(reloaded.run('gradeDraft(X.id)["s1|q"]'), '.45');
  reloaded.ctx.reject = false;
  assert.equal(await reloaded.run('savePendingGrades()'), true);
  assert.equal(login('first', 'math').run('X.d.notas.s1.q'), .45);
  assert.equal(login('first', 'math').run('Object.keys(gradeDraft(X.id)).length'), 0);
});

test('teacher opens a live roster automatically without a preexisting access record', async () => {
  const callbacks = new Map(), writes = [], detached = [];
  const D = {
    ref: (_db, key) => key,
    onValue: (key, receive, fail) => {
      callbacks.set(key, { receive, fail });
      return () => { callbacks.delete(key); detached.push(key); };
    },
    set: async (key, value) => { writes.push([key, value]); }
  };
  const ctx = rosterContext();
  Object.assign(ctx, { Cloud: { uid: 'teacher', db: {}, unsub: [] }, sessionEpoch: 1, base: () => 'school',
    roomCallback: (_epoch, handler) => handler });
  const subscribe = vm.runInContext(section('function subscribeSharedRosters(', 'function subscribeTeacher(') + '\nsubscribeSharedRosters', ctx);
  const live = subscribe(D, 1, () => {});
  const course = 'Inicial PK', key = year + '/' + course;
  callbacks.get('school/rosterVersion').receive(snapshot(1));
  live.refresh({ pk: { id: 'pk', curso: course, anio: year } });
  assert.equal(live.states[key], 'loading');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(writes, [['school/rosterAccess/teacher/' + key, 'pk']]);
  const route = 'school/courseRosters/' + key;
  callbacks.get(route).receive(snapshot({ student: { curso: course, nombre: 'Student' } }));
  assert.equal(live.rosters[year][course].student.curso, course);
  callbacks.get(route).fail({ code: 'PERMISSION_DENIED' });
  assert.equal(live.states[key], 'denied');
  assert.equal(live.rosters[year][course], undefined);
  live.refresh({});
  assert.deepEqual(detached, [route]);
  assert.equal(live.states[key], undefined);
});
