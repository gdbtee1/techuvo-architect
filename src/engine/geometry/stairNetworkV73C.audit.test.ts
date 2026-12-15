/** Optional real exported-project audit, invoked only with TECHUVO_STAIR_AUDIT_INPUT.
 * Does not edit the imported property or persisted studio data.
 */
import {describe,it,expect} from 'vitest';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {homedir} from 'node:os';
import type {FloorPlan} from '../../types/architecture';
import {auditStairNetworkV73C} from './stairNetworkV73C';
const input=process.env.TECHUVO_STAIR_AUDIT_INPUT;
describe('V73C optional exported property audit',()=>{
  const audit=input?it:it.skip;
  audit('writes a read-only Desktop JSON report',()=>{
    const data=JSON.parse(readFileSync(resolve(input!), 'utf8')) as FloorPlan;
    const report=auditStairNetworkV73C(data);
    const stamp=new Date().toISOString().replace(/[:.]/g,'-');
    const destination=resolve(homedir(),'Desktop',`techuvo-v73c-stair-audit-${stamp}.json`);
    writeFileSync(destination,JSON.stringify({propertyName:data.name,propertyId:data.id,...report},null,2)+'\n');
    console.log('V73C REPORT:',destination);
    expect(report.version).toBe('V73C');
    expect(report.readonly).toBe(true);
  });
});
