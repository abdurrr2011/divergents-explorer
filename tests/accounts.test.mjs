import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createAccounts} from '../src/accounts.mjs';

test('school accounts isolate lists and admin roles on a shared browser', async () => {
  const {document} = parseHTML('<html><body></body></html>');
  globalThis.document = document;
  const guest = {saved:['guest'], compare:[]};
  let lists = guest;
  let actor;
  let authChange;
  const pending = {};
  const backend = {
    mode:'supabase',
    auth:{
      onChange(callback) { authChange = callback; },
      async session() { return null; }
    },
    profile:{async get() { return {role:actor === 'owner' ? 'admin' : 'student'}; }},
    lists:{load() { return new Promise(resolve => { pending[actor] = resolve; }); }}
  };
  const accounts = createAccounts({
    backend, $:selector=>document.querySelector(selector),
    getLists:()=>lists, setLists:(saved,compare)=>{lists={saved,compare};},
    routeExists:()=>true, page:()=>'explore', render:()=>{}
  });
  await accounts.start();
  const switchTo = async id => {
    actor = id;
    authChange(id ? 'SIGNED_IN' : 'SIGNED_OUT', id ? {id} : null);
    await Promise.resolve();
    await Promise.resolve();
  };
  await switchTo('owner');
  assert.equal(accounts.isAdmin(),true);
  assert.deepEqual(lists.saved,[]);
  assert.equal(accounts.canChangeLists(),false);

  await switchTo('student');
  assert.equal(accounts.isAdmin(),false);
  pending.owner({saved:['private-to-owner'],compare:[]});
  pending.student({saved:['private-to-student'],compare:[]});
  await Promise.resolve();
  assert.deepEqual(lists.saved,['private-to-student']);
  assert.equal(accounts.canChangeLists(),true);

  await switchTo(null);
  assert.deepEqual(lists,guest);
  assert.equal(accounts.hasSession(),false);
});
