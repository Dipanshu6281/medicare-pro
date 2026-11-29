import {test} from 'node:test';
import assert from 'node:assert/strict';
import {can,date,amount,password,username,text} from '../rules.js';
test('role boundaries',()=>{assert.equal(can('doctor','invoices','read'),false);assert.equal(can('receptionist','notes','read'),false);assert.equal(can('receptionist','staff','write'),false);assert.equal(can('doctor','notes','write'),true);assert.equal(can('admin','staff','write'),true);assert.equal(can('unknown','patients','read'),false)});
test('date and amount checks',()=>{assert.equal(date('2026-02-30'),false);assert.equal(date('2028-02-29'),true);assert.equal(amount(-5),false);assert.equal(amount(500),true);assert.equal(amount('500'),false)});
test('input checks',()=>{assert.equal(password('short'),false);assert.equal(password('a'.repeat(12)),true);assert.equal(username('a b'),false);assert.equal(text('  demo ',10),'demo')});
