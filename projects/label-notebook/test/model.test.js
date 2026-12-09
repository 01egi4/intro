import test from 'node:test';
import assert from 'node:assert/strict';
import {normalise,backup,readBackup,additions,matches} from '../model.js';

const item=(id,changes={})=>normalise({id,name:'Oat crackers',shop:'Corner Market',updatedAt:10,...changes});
test('new records do not imply dietary suitability',()=>{
 const r=item('a',{name:' Oat crackers '});
 assert.equal(r.name,'Oat crackers');
 assert.equal(r.review,'unconfirmed');
 assert.equal(r.photo,'');
});
test('JSON stores label photo and manual mark; imports only expected format',()=>{
 const r=item('abc',{photo:'data:image/jpeg;base64,aaab',review:'recheck',serving:'25 g'});
 assert.deepEqual(readBackup(backup([r])),[r]);
 assert.throws(()=>readBackup('{"format":"other","version":1,"records":[]}'));
 assert.throws(()=>readBackup(backup([{...r,photo:'https://example.com/image.jpg'}])));
 assert.throws(()=>normalise({...r,review:'__proto__'}));
});
test('merge keeps the newest copy and collapses duplicate incoming IDs',()=>{
 const a=item('a'), old=item('a',{updatedAt:4}), fresh=item('a',{updatedAt:12}), newest=item('a',{updatedAt:22});
 const other=item('b');
 assert.deepEqual(additions([a],[old,fresh,other,newest]),[newest,other]);
});
test('filter searches note and ingredients together and groups shop spelling',()=>{
 const a=item('a',{ingredients:'Мука',note:'Monday',review:'reviewed'});
 const b=item('b',{shop:'Other'});
 assert.deepEqual(matches([b,a],'мука monday','corner market','reviewed'),[a]);
 assert.deepEqual(matches([b,a],'muKa'),[]);
 assert.deepEqual(matches([b,a],'','OTHER'),[b]);
});
