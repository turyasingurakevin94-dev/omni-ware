#!/usr/bin/env node
'use strict';
/*
 * The Manager's phone app answers from the push itself (docs/audit/manager/handover.md §6 N-2 … N-7):
 * the one safe answer as a button, 10 s with Undo on the notification, then a job that calls
 * answer_from_push (0184) as the signed-in Manager; no signal waits; a refusal shows the server's words.
 *
 * There is no Android SDK here, so this reads the Java, the manifest, the gradle files, the plugin and
 * the page's side and checks they are wired to each other and to 0184's exact names. It does not compile
 * them: the APK build (.github/workflows/build-manager-app.yml) does. answer_from_push's SQL is
 * test/manager-pushes-db.test.js; push-send and the safe-answer list are test/phone-push.test.js.
 *
 * Run: node test/manager-native-actions.test.js   (or: npm test)
 */
const { read, createReporter } = require('./_extract');

const t = createReporter('manager native actions');
const JAVA = 'apps/manager/android/app/src/main/java/com/omniware/manager/';
const j = (f) => read(JAVA + f + '.java');
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const m184 = read('supabase/migrations/0184_manager_pushes.sql');

/* ---------- 1. the service: the plugin's own, plus drawing a push that carries an answer ---------- */
{
  const svc = code(j('DecideMessagingService'));
  t.check(/class DecideMessagingService extends MessagingService/.test(svc) && /import com\.capacitorjs\.plugins\.pushnotifications\.MessagingService;/.test(svc),
    'DecideMessagingService extends the push plugin\'s MessagingService, so the plugin keeps the token and the page\'s events');
  t.check(/super\.onMessageReceived\(msg\);/.test(svc), 'and hands every push to the plugin first');
  t.check(/msg\.getNotification\(\) == null && data\.get\("title"\) != null && data\.get\("outboxId"\) != null/.test(svc) && /DecideNotify\.ask\(/.test(svc),
    'it draws only a data-only push with a title and an outbox id (the rest the system draws, as before)');
  const n = code(j('DecideNotify'));
  t.check(/new NotificationChannel\(CHANNEL, "Decisions", NotificationManager\.IMPORTANCE_HIGH\)/.test(n), 'on the Decisions channel, high (sound)');
  t.check(/NotificationCompat\.BigTextStyle\(\)\.bigText\(body\)/.test(n), 'the evidence shows whole when opened (BigTextStyle)');
  t.check(/new JSONArray\(data\.get\("actions"\)/.test(n) && /b\.addAction\(0, a\.getString\("label"\), pi\)/.test(n) && /DecideActionReceiver\.answerIntent\(/.test(n),
    'one button per answer the push carries, each to the receiver');
  t.check(/new Intent\(ctx, MainActivity\.class\)/.test(n) && /i\.putExtra\("google\.message_id"/.test(n),
    'a tap opens the app with the push\'s data, so the plugin passes it to pushNotificationActionPerformed (the page opens the decision)');
  t.check((n.match(/FLAG_IMMUTABLE/g) || []).length >= 3, 'every PendingIntent is immutable (Android 12+)');
}

/* ---------- 2. the button: 10 s with Undo, then the job ---------- */
{
  const r = code(j('DecideActionReceiver'));
  t.check(/HOLD_SECONDS = 10;/.test(r) && /setInitialDelay\(HOLD_SECONDS, TimeUnit\.SECONDS\)/.test(r), 'an answer waits 10 s before it goes');
  t.check(/DecideNotify\.held\(/.test(r) && /"Undo"/.test(code(j('DecideNotify'))), 'and the notification says so, with Undo');
  t.check(/setRequiredNetworkType\(NetworkType\.CONNECTED\)/.test(r), 'with no signal the job waits for it');
  t.check(/UUID\.randomUUID\(\)/.test(r) && /enqueueUniqueWork\(work\(key\), ExistingWorkPolicy\.KEEP/.test(r), 'each answer has its own key and one job');
  t.check(/cancelUniqueWork\(work\(key\)\)/.test(r) && /DecideStore\.undo\(ctx, key\)/.test(r) && /DecideNotify\.ask\(ctx, mapOf/.test(r),
    'Undo drops the job (only while it has not started) and puts the ask back');
  const s = code(j('DecideStore'));
  t.check(/static synchronized boolean startSending/.test(s) && /static synchronized boolean undo/.test(s) && /HELD\.equals\(a\.optString\("state"\)\)/.test(s),
    'an Undo and the job never both win: each moves the answer only from held');
}

/* ---------- 3. the job: answer_from_push, 0184's exact names ---------- */
{
  const w = code(j('AnswerWorker'));
  t.check(/create or replace function answer_from_push\(p_outbox_id bigint, p_action text, p_key uuid\)/.test(m184), '0184 has answer_from_push(p_outbox_id, p_action, p_key)');
  t.check(/"\/rest\/v1\/rpc\/answer_from_push"/.test(w) && /\.put\("p_outbox_id", Long\.parseLong/.test(w) && /\.put\("p_action", /.test(w) && /\.put\("p_key", key\)/.test(w),
    'the job calls it with those names over HTTPS');
  t.check(/setRequestProperty\("apikey", anon\)/.test(w) && /setRequestProperty\("Authorization", "Bearer " \+ bearer\)/.test(w), 'as the signed-in Manager (never the service key)');
  t.check(!/service_role|SERVICE_ROLE/i.test(read(JAVA + 'AnswerWorker.java') + read('src/apps/manager/shell/decide.ts')), 'no service key anywhere on the phone');
  t.check(/grant_type=refresh_token/.test(w) && /DecideStore\.rotated\(ctx, s\)/.test(w), 'a run-out access token is renewed, and the new pair kept for the page');
  t.check(/r\.status == 401/.test(w) && /token\(ctx, true\)/.test(w), 'a refused token is renewed once and the answer tried again');
  t.check(/optString\("message"/.test(w) && /DecideNotify\.refused\(ctx, data, label, words\)/.test(w), 'when the books say no, the notification shows the server\'s own words');
  t.check(/Someone else just did this\./.test(m184) && /hint = 'OWSTALE'/.test(m184), '(answer_from_push says "Someone else just did this." when the ask moved)');
  t.check(/catch \(IOException e\) \{\s*return again\(/.test(w) && /Result\.retry\(\)/.test(w), 'the network failing midway tries again later');
  t.check(/DecideNotify\.sent\(ctx, data, label\)/.test(w) && /setTimeoutAfter\(8000\)/.test(code(j('DecideNotify'))), 'it went: "{answer} · done", gone by itself');
  t.check(/"Open the app to answer"/.test(w), 'signed out on the phone: nothing is sent, it asks to open the app');
}

/* ---------- 4. the sign-in, locked on the phone ---------- */
{
  const s = code(j('DecideStore'));
  t.check(/EncryptedSharedPreferences\.create\(/.test(s) && /MasterKey\.KeyScheme\.AES256_GCM/.test(s), 'the sign-in is kept in EncryptedSharedPreferences');
  const b = code(j('DecideBridge'));
  t.check(/@CapacitorPlugin\(name = "DecideBridge"\)/.test(b) && /class DecideBridge extends Plugin/.test(b), 'DecideBridge is a Capacitor plugin');
  for (const m of ['setSession', 'clear', 'pending', 'undo']) t.check(new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`).test(b), `with ${m}`);
  t.check(/RECENT_MS = 10000/.test(b) && /DecideStore\.takeRotated\(/.test(b), 'pending gives the answers of the last 10 s, and a sign-in the phone renewed, once');
  t.check(/registerPlugin\(DecideBridge\.class\);\s*super\.onCreate\(savedInstanceState\);/.test(code(j('MainActivity'))), 'MainActivity registers it before the page starts');
}

/* ---------- 5. manifest and gradle ---------- */
{
  const man = read('apps/manager/android/app/src/main/AndroidManifest.xml');
  t.check(/xmlns:tools="http:\/\/schemas\.android\.com\/tools"/.test(man) && /android:name="com\.capacitorjs\.plugins\.pushnotifications\.MessagingService"\s+tools:node="remove"/.test(man),
    'the manifest takes out the plugin\'s own service');
  t.check(/android:name="\.DecideMessagingService"[\s\S]{0,120}<action android:name="com\.google\.firebase\.MESSAGING_EVENT" \/>/.test(man), 'and puts DecideMessagingService on MESSAGING_EVENT');
  t.check(/<receiver\s+android:name="\.DecideActionReceiver"\s+android:exported="false" \/>/.test(man), 'the receiver is declared, not open to other apps');
  t.check(/android\.permission\.POST_NOTIFICATIONS/.test(man), 'and the app may post notifications');
  const g = read('apps/manager/android/app/build.gradle');
  const v = read('apps/manager/android/variables.gradle');
  t.check(/implementation "androidx\.work:work-runtime:\$androidxWorkVersion"/.test(g) && /androidxWorkVersion = '\d+\.\d+\.\d+'/.test(v), 'gradle: androidx.work:work-runtime');
  t.check(/implementation "androidx\.security:security-crypto:\$androidxSecurityCryptoVersion"/.test(g) && /androidxSecurityCryptoVersion = '/.test(v), 'gradle: androidx.security:security-crypto');
  t.check(/implementation "com\.google\.firebase:firebase-messaging:\$firebaseMessagingVersion"/.test(g) && /firebaseMessagingVersion = '23\.3\.1'/.test(v),
    'gradle: firebase-messaging for RemoteMessage, at the version the push plugin builds with');
  t.check(/versionCode 3\b/.test(g), 'versionCode 3: the build that draws the buttons');
  const wf = read('.github/workflows/build-manager-app.yml');
  t.check(/- 'apps\/manager\/\*\*'/.test(wf) && /\.\/gradlew assembleDebug/.test(wf), 'the APK workflow builds every change under apps/manager (N-8)');
}

/* ---------- 6. the page (the new app, src/apps/manager) ---------- */
{
  const d = read('src/apps/manager/shell/decide.ts');
  const main = read('src/apps/manager/main.tsx');
  t.check(/await beforeStart\(s\); return s;/.test(main), 'the page takes over a renewed sign-in before its first read');
  t.check(/s\.onTokens\(\(t\) => \{ void \(t \? B\.setSession\(t\) : B\.clear\(\)\)/.test(d), 'it gives the phone each sign-in and renewal, and clears it on sign-out');
  t.check(/ph === 'login'\) void B\.clear\(\)/.test(d), 'and clears it whenever the app is at the sign-in');
  t.check(/A\.addListener\('resume'/.test(d) && /ph === 'ready' && early/.test(d), 'on open and on coming back it reads what the phone answered');
  t.check(/holdFromPush\(a\.label,/.test(d) && /B\.undo\(\{ key: a\.key \}\)/.test(d), 'each shows with Undo; still waiting, the phone drops it');
  t.check(/kind === 'credit\.hold' && a\.action === 'credit'[^\n]*kind: 'credit', args: \[Number\(d\.orderId\), false, null\]/.test(d)
    && /kind === 'carton\.ask' && a\.action === 'ok'[^\n]*kind: 'restock', args: \[String\(d\.id\), true\]/.test(d),
    'already gone: On credit is undone by Cash first, Shelf part OK by Not yet (the only two with an opposite)');
  t.check(/a\.label \+ ' · sent'/.test(d) && /a\.state === 'refused'/.test(d), 'the others say "sent"; a refusal says why');
  const idx = read('src/core/manager/supabase/index.ts');
  t.check(/onAuthStateChange\(/.test(idx) && /refresh: String\(x\.refresh_token\)/.test(idx) && /localStorage\.setItem\(MANAGER_AUTH_KEY, json\)/.test(idx),
    'the source tells the sign-in from Supabase, and keeps a renewed one where its client reads it');
  t.check(/function holdFromPush\(label: string, undo: \(\) => void\)/.test(read('src/apps/manager/shell/store.ts')), 'the strip is the one Held of every answer');
  t.check(!/DecideBridge/.test(read('old/manager.html')), 'the old manager.html (frozen) is not touched');
}

process.exit(t.done() ? 1 : 0);
