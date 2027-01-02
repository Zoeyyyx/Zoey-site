import {published} from '../astro-site/public/app/published.js'
import assert from 'node:assert/strict'
let now=0, calls=0, finish
Date.now=()=>now
function load(){calls++;return new Promise(r=>finish=r)}
const a=published(load);assert.equal(a,published(load));finish(1);await a
now=29999;assert.equal(await published(load),1);assert.equal(calls,1)
now=30000;assert.equal(await published(load),1);assert.equal(calls,2)
now=95000;assert.equal(await published(load),1);assert.equal(calls,2)
console.log('95s: old value still returned during unresolved refresh')
finish(2);await Promise.resolve();assert.equal(await published(load),2)
console.log('deduplication and refresh passed')
