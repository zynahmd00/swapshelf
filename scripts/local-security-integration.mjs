import { randomUUID } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

const url = process.env.LOCAL_SUPABASE_URL;
const anonKey = process.env.LOCAL_SUPABASE_ANON_KEY;
const serviceKey = process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) {
  throw new Error('Refusing to run: only explicit loopback Supabase URL and local keys are accepted.');
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const users = [];
const ok = (condition, detail = '') => { if (!condition) throw new Error(detail || 'assertion failed'); };
async function test(name, fn) {
  try { await fn(); results.push({ name, status: 'PASS' }); }
  catch (error) { results.push({ name, status: 'FAIL', cause: String(error?.message ?? error) }); }
}
async function must(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
async function denied(promise) {
  const { data, error } = await promise;
  ok(Boolean(error) || !data || (Array.isArray(data) && data.length === 0), 'expected authorization rejection or filtered result');
}
async function makeUser(label) {
  const email = `security-${label}-${randomUUID()}@example.test`;
  const password = `LocalOnly-${randomUUID()}-Aa9!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const sessionClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: session, error: loginError } = await sessionClient.auth.signInWithPassword({ email, password });
  if (loginError) throw loginError;
  const user = { id: data.user.id, email, client: sessionClient, token: session.session.access_token, refreshToken: session.session.refresh_token };
  users.push(user);
  const { data: areas, error: areaError } = await admin.from('areas').select('id').eq('city', 'Dhaka').eq('is_active', true).limit(1);
  if (areaError || !areas?.[0]) throw areaError ?? new Error('no active Dhaka area seeded');
  user.areaId = areas[0].id;
  const { error: profileError } = await sessionClient.from('profiles').insert({ id: user.id, username: `u-${user.id.replaceAll('-', '').slice(0, 20)}`, display_name: `Test ${label}`, area_id: user.areaId });
  if (profileError) throw profileError;
  return user;
}
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jCqkAAAAASUVORK5CYII=', 'base64'));
let nextProcess;
let nextPort;
function psqlFixture(sql) {
  execFileSync('docker', ['exec', 'supabase_db_swapshelf-local', 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1', '-c', sql], { stdio: 'ignore' });
}
async function startNextServer() {
  const { createServer } = await import('node:net');
  const probe = createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  nextPort = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const appEnv = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  };
  nextProcess = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(nextPort)], {
    cwd: process.cwd(), env: appEnv, stdio: 'ignore', windowsHide: true,
  });
  const base = `http://127.0.0.1:${nextPort}`;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (nextProcess.exitCode !== null) throw new Error(`Next server exited with code ${nextProcess.exitCode}`);
    try {
      const response = await fetch(base);
      if (response.ok) return base;
    } catch { /* server is still starting */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Next server did not start within 30 seconds');
}
async function stopNextServer() {
  if (!nextProcess || nextProcess.exitCode !== null) return;
  nextProcess.kill();
  await new Promise((resolve) => {
    const timeout = setTimeout(resolve, 3000);
    nextProcess.once('exit', () => { clearTimeout(timeout); resolve(); });
  });
  nextProcess = undefined;
}
async function requestCookie(user) {
  let cookies = [];
  const cookieClient = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookies,
      setAll: (updates) => {
        const values = new Map(cookies.map((cookie) => [cookie.name, cookie]));
        for (const update of updates) values.set(update.name, { name: update.name, value: update.value });
        cookies = [...values.values()];
      },
    },
  });
  const { error } = await cookieClient.auth.setSession({ access_token: user.token, refresh_token: user.refreshToken });
  if (error) throw error;
  return cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
}
async function upload(user, listingId, name = `${randomUUID()}.png`, content = png, contentType = 'image/png') {
  const path = `${user.id}/${listingId}/${name}`;
  const { error } = await user.client.storage.from('listing-photos').upload(path, new Blob([content], { type: contentType }), { contentType, upsert: false });
  return { path, error };
}
async function publish(user, listingId, bookId, path, overrides = {}) {
  return user.client.rpc('publish_listing', {
    p_listing_id: listingId, p_book_id: bookId, p_condition: 'good', p_edition: null,
    p_description: 'Disposable local security fixture', p_area_id: user.areaId,
    p_exchange_mode: 'direct', p_credit_value: null, p_storage_path: path,
    p_attest_physical_book_photo: true, ...overrides,
  });
}

try {
  const [a, b, c] = await Promise.all([makeUser('a'), makeUser('b'), makeUser('c')]);
  const book = await must(a.client.from('books').insert({ title: `Local fixture ${randomUUID()}`, normalized_title: `local fixture ${randomUUID()}` }).select('id').single());
  const bBook = await must(b.client.from('books').insert({ title: `Local fixture ${randomUUID()}`, normalized_title: `local fixture ${randomUUID()}` }).select('id').single());
  const listingA = randomUUID();
  const listingB = randomUUID();

  await test('Anonymous raw and public profile access', async () => {
    await denied(anon.from('profiles').select('*').eq('id', a.id));
    const profile = await must(anon.from('public_profiles').select('*').eq('profile_id', a.id).single());
    ok(Object.keys(profile).sort().join(',') === 'area_name,avatar_url,bio,display_name,profile_id', `unexpected public fields: ${Object.keys(profile)}`);
    ok(profile.display_name === 'Test a');
  });
  await test('Owner versus unrelated profile access and profile field restrictions', async () => {
    const own = await must(a.client.from('profiles').select('*').eq('id', a.id).single());
    ok(own.phone_verified === false);
    await denied(b.client.from('profiles').select('*').eq('id', a.id));
    const safeUpdate = await a.client.from('profiles').update({ display_name: 'Updated A', bio: 'Test bio' }).eq('id', a.id);
    ok(!safeUpdate.error, safeUpdate.error?.message);
    const trustedUpdate = await a.client.from('profiles').update({ phone_verified: true }).eq('id', a.id);
    ok(Boolean(trustedUpdate.error), 'phone_verified update unexpectedly succeeded');
    const forged = await b.client.from('profiles').insert({ id: a.id, username: `forged-${randomUUID()}`, display_name: 'Forged' });
    ok(Boolean(forged.error), 'forged profile insert unexpectedly succeeded');
  });
  await test('Catalogue permissions and forged creator', async () => {
    const ownBook = await must(a.client.from('books').select('created_by').eq('id', book.id).single());
    ok(ownBook.created_by === a.id);
    const edit = await a.client.from('books').update({ title: 'tamper' }).eq('id', book.id);
    ok(Boolean(edit.error), 'shared catalogue update unexpectedly succeeded');
    const forgedBook = await b.client.from('books').insert({ title: 'Forged', normalized_title: 'forged', created_by: a.id });
    ok(Boolean(forgedBook.error), 'forged created_by unexpectedly succeeded');
  });
  await test('Storage upload/read/delete authorization', async () => {
    const image = await upload(a, listingA);
    ok(!image.error, image.error?.message);
    await denied(b.client.storage.from('listing-photos').download(image.path));
    await denied(anon.storage.from('listing-photos').download(image.path));
    const ownerRead = await a.client.storage.from('listing-photos').download(image.path);
    ok(!ownerRead.error, ownerRead.error?.message);
    const bDelete = await b.client.storage.from('listing-photos').remove([image.path]);
    ok(Boolean(bDelete.error) || bDelete.data?.length === 0, 'unrelated object deletion unexpectedly succeeded');
    const bUpload = await b.client.storage.from('listing-photos').upload(`${a.id}/${listingA}/${randomUUID()}.png`, new Blob([png], { type: 'image/png' }), { contentType: 'image/png' });
    ok(Boolean(bUpload.error), 'forged owner-path upload unexpectedly succeeded');
    const shallowPath = await a.client.storage.from('listing-photos').upload(`${a.id}/${randomUUID()}.png`, new Blob([png], { type: 'image/png' }), { contentType: 'image/png' });
    ok(Boolean(shallowPath.error), 'malformed owner path unexpectedly succeeded');
    const wrongMime = await upload(a, listingA, `${randomUUID()}.txt`, new TextEncoder().encode('not image'), 'text/plain');
    ok(Boolean(wrongMime.error), 'disallowed MIME upload unexpectedly succeeded');
    const oversized = await upload(a, listingA, `${randomUUID()}.png`, new Uint8Array(8 * 1024 * 1024 + 1), 'image/png');
    ok(Boolean(oversized.error), 'oversized upload unexpectedly succeeded');
    const disposable = await upload(a, randomUUID());
    ok(!disposable.error, disposable.error?.message);
    const ownerDelete = await a.client.storage.from('listing-photos').remove([disposable.path]);
    ok(!ownerDelete.error, ownerDelete.error?.message);
    a.uploadPath = image.path;
  });
  await test('Publication validation and rollback', async () => {
    const missingId = randomUUID();
    const missing = await publish(a, missingId, book.id, `${a.id}/${missingId}/missing.png`);
    ok(Boolean(missing.error), 'missing image publication unexpectedly succeeded');
    const absent = await admin.from('book_listings').select('id').eq('id', missingId).maybeSingle();
    ok(!absent.error && absent.data === null, 'failed publish left listing data');
    const falseAttestId = randomUUID();
    const falseUpload = await upload(a, falseAttestId);
    ok(!falseUpload.error, falseUpload.error?.message);
    const falseAttest = await publish(a, falseAttestId, book.id, falseUpload.path, { p_attest_physical_book_photo: false });
    ok(Boolean(falseAttest.error) && falseAttest.error.message.includes('attestation'), `expected attestation rejection, got ${falseAttest.error?.message ?? 'success'}`);
    const wrongAreaId = randomUUID();
    const wrongAreaUpload = await upload(a, wrongAreaId);
    const wrongArea = await publish(a, wrongAreaId, book.id, wrongAreaUpload.path, { p_area_id: randomUUID() });
    ok(Boolean(wrongArea.error) && wrongArea.error.message.includes('area'), `expected area rejection, got ${wrongArea.error?.message ?? 'success'}`);
    const wrongOwnerId = randomUUID();
    const wrongOwner = await publish(b, wrongOwnerId, bBook.id, a.uploadPath);
    ok(Boolean(wrongOwner.error) && wrongOwner.error.message.includes('path'), `expected path rejection, got ${wrongOwner.error?.message ?? 'success'}`);
    for (const id of [falseAttestId, wrongAreaId, wrongOwnerId]) {
      const { data } = await admin.from('book_listings').select('id').eq('id', id).maybeSingle();
      ok(data === null, `failed publish ${id} left listing`);
    }
    const valid = await publish(a, listingA, book.id, a.uploadPath);
    ok(!valid.error, `valid publication failed: ${valid.error?.message}; code=${valid.error?.code}; details=${valid.error?.details}; hint=${valid.error?.hint}`);
    const published = await must(anon.from('book_listings').select('id,status').eq('id', listingA).single());
    ok(published.status === 'available');
    const signed = await anon.storage.from('listing-photos').createSignedUrl(a.uploadPath, 1);
    ok(!signed.error && signed.data?.signedUrl, `anonymous signed URL issuance failed: ${signed.error?.message}`);
    const firstRead = await fetch(signed.data.signedUrl);
    ok(firstRead.ok, `signed URL failed before expiry with HTTP ${firstRead.status}`);
    await new Promise((resolve) => setTimeout(resolve, 1600));
    const expiredRead = await fetch(signed.data.signedUrl);
    ok(!expiredRead.ok, `one-second signed URL remained valid after expiration (HTTP ${expiredRead.status})`);
    const invalidSigned = await anon.storage.from('listing-photos').createSignedUrl(`${randomUUID()}/${randomUUID()}/not-associated.png`, 60);
    ok(Boolean(invalidSigned.error), 'signed URL was issued for an unassociated object path');
    const bDelete = await b.client.storage.from('listing-photos').remove([a.uploadPath]);
    ok(Boolean(bDelete.error) || bDelete.data?.length === 0, 'other user deleted published evidence');
    const ownerDelete = await a.client.storage.from('listing-photos').remove([a.uploadPath]);
    ok(Boolean(ownerDelete.error) || ownerDelete.data?.length === 0, 'owner deleted active evidence');
    const status = await a.client.from('book_listings').update({ status: 'exchanged' }).eq('id', listingA);
    ok(Boolean(status.error), 'direct listing status update unexpectedly succeeded');
    const edit = await a.client.from('book_listings').update({ description: 'safe edit' }).eq('id', listingA);
    ok(!edit.error, edit.error?.message);
    a.listingId = listingA;
  });
  await test('Authenticated unrelated read of published photo', async () => {
    const read = await b.client.storage.from('listing-photos').download(a.uploadPath);
    ok(!read.error, `unrelated authenticated read denied: ${read.error?.message}`);
    const signed = await b.client.storage.from('listing-photos').createSignedUrl(a.uploadPath, 60);
    ok(!signed.error && Boolean(signed.data?.signedUrl), `unrelated signed URL request failed: ${signed.error?.message}`);
  });
  await test('Anonymous read of published photo', async () => {
    const read = await anon.storage.from('listing-photos').download(a.uploadPath);
    ok(!read.error, `anonymous published-photo read denied: ${read.error?.message}`);
  });
  await test('Listing visibility and unrelated-user ownership', async () => {
    const listing = await must(b.client.from('book_listings').select('id,owner_id').eq('id', listingA).single());
    ok(listing.owner_id === a.id);
    const bEdit = await b.client.from('book_listings').update({ description: 'tamper' }).eq('id', listingA).select('id');
    ok(Boolean(bEdit.error) || bEdit.data?.length === 0, `unrelated user edited listing: ${JSON.stringify(bEdit.data)}`);
    const archived = await a.client.rpc('archive_my_listing', { p_listing_id: listingA });
    ok(!archived.error, archived.error?.message);
    await denied(b.client.from('book_listings').select('id').eq('id', listingA));
    const privatePhotoRead = await anon.storage.from('listing-photos').download(a.uploadPath);
    ok(Boolean(privatePhotoRead.error), 'anonymous user read a photo for an archived listing');
    const privateSigned = await anon.storage.from('listing-photos').createSignedUrl(a.uploadPath, 60);
    ok(Boolean(privateSigned.error), 'signed URL was issued for an archived listing photo');
    const unrelatedPrivateRead = await b.client.storage.from('listing-photos').download(a.uploadPath);
    ok(Boolean(unrelatedPrivateRead.error), 'unrelated user read an archived listing photo');
  });

  await test('Publication rejects corrupted MIME and size metadata atomically', async () => {
    for (const [label, mimetype, size] of [['invalid MIME', 'text/plain', 50], ['oversized', 'image/png', 8388609]]) {
      const id = randomUUID();
      const path = `${a.id}/${id}/${randomUUID()}.png`;
      const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
      const metadata = JSON.stringify({ mimetype, size });
      psqlFixture(`insert into storage.objects(bucket_id,name,owner,owner_id,metadata) values ('listing-photos',${quote(path)},${quote(a.id)}::uuid,${quote(a.id)},${quote(metadata)}::jsonb)`);
      const attempt = await publish(a, id, book.id, path);
      ok(Boolean(attempt.error) && /uploaded|valid uploaded/i.test(attempt.error.message), `${label} metadata was not rejected by publish_listing: ${attempt.error?.message ?? 'success'}`);
      const { data } = await admin.from('book_listings').select('id').eq('id', id).maybeSingle();
      ok(data === null, `${label} failure left a listing row`);
      // These rows have no corresponding object bytes: remove only the exact
      // fixture created above through the database's guarded test cleanup path.
      psqlFixture(`begin; select set_config('storage.allow_delete_query','true',true); delete from storage.objects where bucket_id='listing-photos' and name=${quote(path)}; commit;`);
    }
  });
  await test('Unattested image on an available listing is not publicly readable', async () => {
    const unverified = await upload(a, listingA);
    ok(!unverified.error, unverified.error?.message);
    const association = await admin.from('listing_images').insert({ listing_id: listingA, storage_path: unverified.path, sort_order: 1 });
    ok(!association.error, association.error?.message);
    const signed = await anon.storage.from('listing-photos').createSignedUrl(unverified.path, 60);
    ok(Boolean(signed.error), 'signed URL was issued for an unattested image');
    const removedRow = await admin.from('listing_images').delete().eq('storage_path', unverified.path);
    ok(!removedRow.error, removedRow.error?.message);
    const removedObject = await admin.storage.from('listing-photos').remove([unverified.path]);
    ok(!removedObject.error, removedObject.error?.message);
  });

  // Seed exchange history only in this local project through service-role fixtures.
  const exchangeId = randomUUID();
  const conversationId = randomUUID();
  const imageBPath = `${b.id}/${listingB}/${randomUUID()}.png`;
  const imageB = await b.client.storage.from('listing-photos').upload(imageBPath, new Blob([png], { type: 'image/png' }), { contentType: 'image/png' });
  if (imageB.error) throw imageB.error;
  const bPub = await publish(b, listingB, bBook.id, imageBPath);
  if (bPub.error) throw bPub.error;
  b.listingId = listingB; b.uploadPath = imageBPath;

  await test('Listing image access after publication', async () => {
    const bRead = await b.client.storage.from('listing-photos').download(imageBPath);
    ok(!bRead.error, bRead.error?.message);
    const imageMeta = await must(b.client.from('listing_images').select('storage_path').eq('listing_id', listingB));
    ok(imageMeta.some((row) => row.storage_path === imageBPath));
  });
  await test('Exchange, conversation, message and review participant access', async () => {
    const seeded = await admin.from('exchanges').insert({ id: exchangeId, initiator_id: b.id, recipient_id: a.id, exchange_type: 'direct', requested_listing_id: listingA, offered_listing_id: listingB, status: 'accepted' });
    ok(!seeded.error, seeded.error?.message);
    const conv = await admin.from('conversations').insert({ id: conversationId, exchange_id: exchangeId });
    ok(!conv.error, conv.error?.message);
    const msg = await admin.from('messages').insert({ conversation_id: conversationId, sender_id: b.id, body: 'Disposable test message' });
    ok(!msg.error, msg.error?.message);
    const review = await admin.from('reviews').insert({ exchange_id: exchangeId, reviewer_id: b.id, reviewee_id: a.id, rating: 5, comment: 'Disposable test review' });
    ok(!review.error, review.error?.message);
    const aRows = await must(a.client.from('exchanges').select('id').eq('id', exchangeId));
    const bRows = await must(b.client.from('exchanges').select('id').eq('id', exchangeId));
    const cRows = await must(c.client.from('exchanges').select('id').eq('id', exchangeId));
    ok(aRows.length === 1 && bRows.length === 1 && cRows.length === 0, 'exchange participant filtering incorrect');
    const messages = await must(a.client.from('messages').select('id').eq('conversation_id', conversationId));
    const cMessages = await must(c.client.from('messages').select('id').eq('conversation_id', conversationId));
    ok(messages.length === 1 && cMessages.length === 0, 'message participant filtering incorrect');
  });
  await test('Credit ledger read/write restrictions', async () => {
    const entryId = randomUUID();
    const inserted = await admin.from('credit_ledger').insert({ id: entryId, user_id: b.id, entry_group_id: randomUUID(), bucket: 'available', amount: 4, entry_type: 'admin_adjustment' });
    ok(!inserted.error, inserted.error?.message);
    const write = await b.client.from('credit_ledger').insert({ user_id: b.id, entry_group_id: randomUUID(), bucket: 'available', amount: 1, entry_type: 'admin_adjustment' });
    ok(Boolean(write.error), 'authenticated ledger write unexpectedly succeeded');
    const own = await must(b.client.from('credit_ledger').select('id').eq('id', entryId));
    const other = await must(a.client.from('credit_ledger').select('id').eq('id', entryId));
    ok(own.length === 1 && other.length === 0, 'ledger ownership filtering incorrect');
    const anonRead = await anon.from('credit_ledger').select('id');
    ok(Boolean(anonRead.error), 'anonymous ledger access unexpectedly succeeded');
  });
  await test('Report visibility and target deletion snapshot', async () => {
    const cBook = await must(c.client.from('books').insert({ title: `Local target ${randomUUID()}`, normalized_title: `local target ${randomUUID()}` }).select('id').single());
    const cListingId = randomUUID();
    const cImage = await upload(c, cListingId);
    ok(!cImage.error, cImage.error?.message);
    const cPublished = await publish(c, cListingId, cBook.id, cImage.path);
    ok(!cPublished.error, cPublished.error?.message);
    const inserted = await a.client.from('reports').insert({ reporter_id: a.id, listing_id: cListingId, reason: 'security test target', details: 'synthetic local test only' }).select('id').single();
    ok(!inserted.error, inserted.error?.message);
    const myReport = await must(a.client.from('reports').select('id').eq('id', inserted.data.id));
    const hiddenReport = await must(b.client.from('reports').select('id').eq('id', inserted.data.id));
    ok(myReport.length === 1 && hiddenReport.length === 0, 'report visible to wrong user');
    const deleted = await admin.from('book_listings').delete().eq('id', cListingId);
    ok(!deleted.error, deleted.error?.message);
    const saved = await must(admin.from('reports').select('listing_id,target_snapshot').eq('id', inserted.data.id).single());
    ok(saved.listing_id === null && saved.target_snapshot?.listing?.listing_id === cListingId, 'report target snapshot not retained');
    b.deletedListing = true;
    b.reportId = inserted.data.id;
  });
  await test('Account anonymization, retained history, image archive and old JWT rejection', async () => {
    const accountReport = await b.client.from('reports').insert({ reporter_id: b.id, listing_id: listingA, reason: 'local anonymization fixture', details: 'synthetic local test only' }).select('id').single();
    ok(!accountReport.error, accountReport.error?.message);
    b.reportId = accountReport.data.id;
    const orphanId = randomUUID();
    const orphan = await b.client.storage.from('listing-photos').upload(`${b.id}/${orphanId}/${randomUUID()}.png`, new Blob([png], { type: 'image/png' }), { contentType: 'image/png' });
    ok(!orphan.error, orphan.error?.message);
    const base = await startNextServer();
    // NextRequest normalizes a loopback URL's origin to `localhost` while the
    // listener remains bound to 127.0.0.1.
    const sameOrigin = base.replace('127.0.0.1', 'localhost');
    const accountCookie = await requestCookie(b);
    const noSession = await fetch(`${base}/api/account/anonymize`, { method: 'POST', headers: { origin: sameOrigin } });
    const noSessionBody = await noSession.text();
    ok(noSession.status === 401, `unauthenticated account deletion returned ${noSession.status}, expected 401; body=${noSessionBody}`);
    const badOrigin = await fetch(`${base}/api/account/anonymize`, { method: 'POST', headers: { origin: 'http://example.invalid', cookie: accountCookie } });
    ok(badOrigin.status === 403, `cross-origin account deletion returned ${badOrigin.status}, expected 403`);
    const deletedResponse = await fetch(`${base}/api/account/anonymize`, { method: 'POST', headers: { origin: sameOrigin, cookie: accountCookie } });
    const deletedBody = await deletedResponse.json();
    ok(deletedResponse.status === 200 && deletedBody.ok === true, `authenticated local account deletion failed (${deletedResponse.status}): ${JSON.stringify(deletedBody)}`);
    await stopNextServer();
    const orphanPath = `${b.id}/${orphanId}`;
    const profile = await must(admin.from('profiles').select('id').eq('id', b.id));
    ok(profile.length === 0, 'Auth deletion did not remove anonymized profile row');
    const listing = await must(admin.from('book_listings').select('status,owner_id,owner_profile_id_snapshot').eq('id', listingB).single());
    ok(listing.status === 'archived' && listing.owner_id === null && listing.owner_profile_id_snapshot === b.id, 'listing history/ownership snapshot incorrect');
    const exchange = await must(admin.from('exchanges').select('initiator_id,initiator_id_snapshot').eq('id', exchangeId).single());
    ok(exchange.initiator_id === null && exchange.initiator_id_snapshot === b.id, 'exchange participant history not preserved');
    const message = await must(admin.from('messages').select('sender_id,sender_profile_id_snapshot').eq('conversation_id', conversationId).single());
    ok(message.sender_id === null && message.sender_profile_id_snapshot === b.id, 'message sender history not preserved');
    const review = await must(admin.from('reviews').select('reviewer_id,reviewer_profile_id_snapshot').eq('exchange_id', exchangeId).single());
    ok(review.reviewer_id === null && review.reviewer_profile_id_snapshot === b.id, 'review history not preserved');
    const ledger = await must(admin.from('credit_ledger').select('user_id,user_profile_id_snapshot').eq('user_profile_id_snapshot', b.id).single());
    ok(ledger.user_id === null && ledger.user_profile_id_snapshot === b.id, 'ledger history not preserved');
    const report = await must(admin.from('reports').select('reporter_id,reporter_profile_id_snapshot').eq('id', b.reportId).single());
    ok(report.reporter_id === null && report.reporter_profile_id_snapshot === b.id, 'reporter history was not preserved');
    const oldJwtRows = await b.client.from('credit_ledger').select('id').eq('user_profile_id_snapshot', b.id);
    ok(!oldJwtRows.error && oldJwtRows.data.length === 0, 'old JWT still reads protected ledger data');
    const archivedCheck = await admin.storage.from('listing-photos').list(`archived/${b.id}`, { limit: 20 });
    ok(!archivedCheck.error && archivedCheck.data.length > 0, 'archived photo was not retained');
    const orphanCheck = await admin.storage.from('listing-photos').list(orphanPath, { limit: 20 });
    ok(!orphanCheck.error && orphanCheck.data.length === 0, 'orphan upload was not cleaned');
  });
} catch (error) {
  results.push({ name: 'Harness setup', status: 'FAIL', cause: String(error?.message ?? error) });
} finally {
  await stopNextServer();
  for (const user of users) {
    await admin.auth.admin.deleteUser(user.id).catch(() => {});
  }
  console.log(JSON.stringify(results, null, 2));
  process.exitCode = results.some((r) => r.status !== 'PASS') ? 1 : 0;
}
