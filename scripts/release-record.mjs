// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import Ajv from 'ajv/dist/2020.js';
import {validateProductVersion} from './product-version.mjs';
export const releaseScopes=['repository','website','product-windows','product-linux','product-macos','windows-packages','linux-packages','macos-packages'];
export const documentationChecks=['rendering','navigation','links-assets','version-selection','search','schemas-examples','review'];
export const canonical=value=>JSON.stringify(order(value));
function order(value){if(Array.isArray(value))return value.map(order);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,order(value[key])]));return value;}
export const releaseHash=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:canonical(value)).digest('hex');
export const publicationDigest=publication=>releaseHash(publication);
export function releasePredecessor(version,published){
 validateProductVersion(version);if(published===null)return null;validateProductVersion(published.version);const previous=published.version===version?published.previousVersion:published.version;if(previous!==null)validateProductVersion(previous);assert.notEqual(previous,version,'Release cannot be its own predecessor');return previous;
}
export function releaseDigest(record){const {state,candidateId,gates,publication,...immutable}=record;return releaseHash(immutable);}
export const artifactUrl=(repository,version,name)=>`https://github.com/${repository}/releases/download/v${version}/${name}`;
export function productArtifactFormat(version,platform,edition){
 if(version==='0.1.0')return platform==='windows'?'zip':platform==='linux'?(edition==='full'?'deb':'tar.gz'):(edition==='full'?'dmg':'zip');
 return platform==='windows'?(edition==='full'&&version!=='0.2.0'?'msi':'exe'):platform==='linux'?(edition==='full'?'run':'elf'):(edition==='full'?'pkg':'mach-o');
}
const ajv=new Ajv({allErrors:true,strict:true,ownProperties:true}).addKeyword('x-release-version');ajv.addFormat('date-time',value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)&&Number.isFinite(Date.parse(value)));
const validate=ajv.compile(JSON.parse(await readFile(new URL('../schemas/v0.3.0/release-record.schema.json',import.meta.url),'utf8')));
const portableValidators=new Map();
function portableValidator(version){
 if(!portableValidators.has(version)){
  const schema=JSON.parse(readFileSync(new URL(`../schemas/v${version}/release-record.schema.json`,import.meta.url),'utf8'));
  assert.equal(schema['x-release-version'],version,'Portable release schema version mismatch');
  portableValidators.set(version,ajv.compile(schema));
 }
 return portableValidators.get(version);
}
const unique=(items,message)=>assert.equal(new Set(items).size,items.length,message);
const portableTargets = [
 {platform:'windows',format:'zip',job:'portable-windows-x64'},
 {platform:'linux',format:'tar.gz',job:'portable-linux-x64'},
];

function validatePortableRelease(record) {
 const version=validateProductVersion(record.version);
 const validatePortable=portableValidator(version);
 assert.ok(validatePortable(record),'Invalid portable release record: '+ajv.errorsText(validatePortable.errors));
 const {previousVersion,repository,source,qualification,artifacts,documentation,publication}=record;
 const [major,minor]=version.split('.').map(BigInt);
 assert.ok(major>0n||minor>=4n,'Portable release record predates the portable product');
 if(previousVersion!==null){
  validateProductVersion(previousVersion);
  assert.notEqual(previousVersion,version,'Release cannot be its own predecessor');
 }
 assert.equal(record.candidateId,releaseDigest(record),'Release immutable identity digest mismatch');
 assert.equal(documentation.version,'v'+version,'Documentation/release version mismatch');
 unique(qualification.jobs.map(job=>job.id),'Duplicate qualification job identity');
 assert.deepEqual(qualification.jobs.map(job=>job.name).sort(),portableTargets.map(target=>target.job).sort(),
  'Both portable qualification jobs required');
 unique(artifacts.map(asset=>asset.name),'Duplicate release asset');
 for(const {platform,format} of portableTargets){
  const rows=artifacts.filter(asset=>asset.role==='package'&&asset.platform===platform);
  assert.equal(rows.length,1,'One package required for '+platform);
  assert.equal(rows[0].format,format,'Incorrect portable archive format');
  assert.equal(rows[0].name,`local-media-gallery-${platform}-x64-v${version}.${format}`,'Incorrect portable archive name');
 }
 const checksums=artifacts.find(asset=>asset.role==='checksums');
 assert.equal(checksums?.name,'SHA256SUMS.txt','Portable checksum asset required');
 assert.equal(publication.repository,repository);
 assert.equal(publication.tag,'v'+version,'Published tag mismatch');
 assert.equal(publication.sourceRevision,source.revision,'Published source mismatch');
 assert.equal(publication.htmlUrl,`https://github.com/${repository}/releases/tag/v${version}`);
 unique(publication.assets.map(asset=>asset.name),'Duplicate published asset');
 unique(publication.assets.map(asset=>asset.id),'Duplicate published asset identity');
 for(const asset of artifacts){
  assert.equal(asset.url,artifactUrl(repository,version,asset.name),'Release asset URL identity mismatch');
  assert.ok(BigInt(asset.bytes)<=18446744073709551615n,'Release byte count overflow');
  const observed=publication.assets.find(item=>item.name===asset.name);
  assert.ok(observed,'Missing published asset '+asset.name);
  for(const key of ['bytes','sha256','url'])assert.equal(observed[key],asset[key],'Published asset '+key+' mismatch');
 }
 return record;
}

export function createCandidate(immutable,options={}){
 const record={formatVersion:1,product:'local-media-gallery',...structuredClone(immutable),state:'candidate',candidateId:'0'.repeat(64),gates:{before:null,after:null},publication:null};
 record.artifacts.sort((a,b)=>a.name.localeCompare(b.name,'en'));record.qualification.scopes.sort((a,b)=>a.scope.localeCompare(b.scope,'en'));record.candidateId=releaseDigest(record);return validateRelease(record,options);
}
export function validateGate(record,gate,phase){
 assert.equal(gate.result,'pass','Documentation gate must pass');assert.equal(gate.phase,phase,'Documentation gate phase');
 assert.equal(gate.candidateId,record.candidateId,'Documentation gate candidate binding');assert.equal(gate.sourceRevision,record.source.revision,'Documentation gate source binding');assert.equal(gate.sourceSha256,record.source.sha256,'Documentation gate source binding');assert.equal(gate.snapshotsSha256,record.documentation.retainedSha256,'Documentation gate snapshot binding');
 unique(gate.checks.map(c=>c.name),'Duplicate documentation gate checks');assert.deepEqual(gate.checks.map(c=>c.name).sort(),[...documentationChecks].sort(),'Complete documentation gate checks required');assert.ok(gate.checks.every(c=>c.result==='pass'),'Documentation gate check failed');
 if(phase==='candidate')assert.equal(gate.publicationSha256,null,'Candidate gate cannot claim publication');else{assert.ok(record.publication,'Publication gate needs observed publication');assert.equal(gate.publicationSha256,publicationDigest(record.publication),'Documentation gate publication binding');}
}
export function validateRelease(record,{allowFixture=false,requirePublished=false}={}){
 if(record?.formatVersion===2)return validatePortableRelease(record);
 assert.ok(validate(record),'Invalid release record: '+ajv.errorsText(validate.errors));validateProductVersion(record.version,{windows:true});if(record.previousVersion!==null)validateProductVersion(record.previousVersion);
 assert.ok(allowFixture||record.qualification.mode==='native','Controlled fixture evidence cannot authorize production consumers');
 assert.equal(record.candidateId,releaseDigest(record),'Release immutable identity digest mismatch');assert.equal(record.documentation.version,'v'+record.version,'Documentation/release version mismatch');
 const scopes=record.qualification.scopes;unique(scopes.map(s=>s.scope),'Duplicate qualification scope');assert.deepEqual(scopes.map(s=>s.scope).sort(),[...releaseScopes].sort(),'Complete native/repository/site qualification required');for(const scope of scopes)assert.ok(Math.abs(scope.preparationSeconds+scope.qualificationSeconds-scope.combinedSeconds)<0.002,'Qualification accounting mismatch');
 unique(record.artifacts.map(a=>a.name),'Duplicate release asset');const rows=record.artifacts.filter(a=>a.role==='package');assert.equal(rows.length,6,'Six ordinary package rows required');unique(rows.map(a=>a.platform+'/'+a.edition),'Duplicate package row');
 for(const platform of ['windows','linux','macos'])for(const edition of ['full','lite']){const row=rows.find(a=>a.platform===platform&&a.edition===edition);assert.ok(row,'Missing elected package row');assert.equal(row.architecture,platform==='macos'?'aarch64':'x86_64');assert.equal(row.format,productArtifactFormat(record.version,platform,edition));assert.equal(row.evidence.scope,platform+'-packages','Native package evidence mismatch');if(record.version!=='0.1.0'){assert.equal(row.inventory.files,1,'One downloaded product file required');assert.ok(!row.name.toLowerCase().includes('candidate'),'Final product names must omit candidate');}}
 for(const asset of record.artifacts){assert.equal(asset.url,artifactUrl(record.repository,record.version,asset.name),'Release asset URL identity mismatch');assert.ok(['elf','mach-o'].includes(asset.format)||asset.name.endsWith('.'+asset.format),'Release filename/format mismatch');assert.ok(!asset.name.endsWith('.')&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(asset.name),'Unsafe release filename');assert.ok(BigInt(asset.bytes)<=18446744073709551615n&&BigInt(asset.inventory.bytes)<=18446744073709551615n,'Release byte count overflow');if(asset.forArtifact)assert.ok(rows.some(a=>a.name===asset.forArtifact),'Supporting asset has no primary package');}
 if(record.version==='0.1.0'){const linux=rows.find(a=>a.platform==='linux'&&a.edition==='full');assert.ok(record.artifacts.some(a=>a.role==='update-descriptor'&&a.platform==='linux'&&a.edition==='full'&&a.forArtifact===linux.name&&a.format==='json'),'Historical Linux Full update descriptor required');}
 if(record.gates.before)validateGate(record,record.gates.before,'candidate');if(record.gates.after)validateGate(record,record.gates.after,'publication');
 if(record.publication){const p=record.publication;assert.equal(p.repository,record.repository);assert.equal(p.sourceRevision,record.source.revision,'Published source mismatch');assert.equal(p.tag,'v'+record.version,'Published tag mismatch');assert.equal(p.htmlUrl,`https://github.com/${record.repository}/releases/tag/v${record.version}`);unique(p.assets.map(a=>a.name),'Duplicate published asset');unique(p.assets.map(a=>a.id),'Duplicate published asset identity');assert.equal(p.assets.length,record.artifacts.length,'Incomplete published assets');for(const asset of record.artifacts){const found=p.assets.find(a=>a.name===asset.name);assert.ok(found,'Missing published asset');for(const key of ['bytes','sha256','url'])assert.equal(found[key],asset[key],'Published asset '+key+' mismatch');}}
 if(requirePublished||record.state==='published'){assert.equal(record.state,'published','Verified published record required');assert.notEqual(record.version,'0.0.0','Specification baseline cannot be a product release');assert.ok(record.publication&&record.gates.before&&record.gates.after,'Published release requires both documentation gates and actual publication');}
 return record;
}
export function attachGate(record,gate,options={}){const next=structuredClone(record);next.gates[gate.phase==='candidate'?'before':'after']=structuredClone(gate);return validateRelease(next,options);}
export function downloadProjection(record){
 const packages=record.artifacts.filter(asset=>asset.role==='package');
 const portable=record.formatVersion===2;
 if(portable)packages.sort((a,b)=>portableTargets.findIndex(t=>t.platform===a.platform)-portableTargets.findIndex(t=>t.platform===b.platform));
 const artifacts=packages.map(a=>({edition:a.edition,platform:a.platform,architecture:a.architecture,
  filename:a.name,url:a.url,sha256:a.sha256,format:a.format,
  delivery:portable||record.version==='0.1.0'?'archive':a.edition==='full'?'installer':'executable'}));
 const checksums=portable?record.artifacts.find(asset=>asset.role==='checksums').url:null;
 return {version:record.version,artifacts,...(portable?{checksums,releaseUrl:record.publication.htmlUrl}:{})};
}
export function publishedView(record,options={}){validateRelease(record,{...options,requirePublished:true});return downloadProjection(record);}
export function parseReleaseRecord(bytes,options={}){assert.ok(Buffer.byteLength(bytes)<=32*1024*1024,'Release JSON exceeds bound');if(Buffer.isBuffer(bytes))assert.ok(!bytes.subarray(0,3).equals(Buffer.from([0xef,0xbb,0xbf])),'Release JSON BOM refused');const text=Buffer.isBuffer(bytes)?new TextDecoder('utf-8',{fatal:true}).decode(bytes):bytes;const record=JSON.parse(text);assert.equal(text,canonical(record)+'\n','Canonical release JSON required (no duplicate fields)');return validateRelease(record,options);}
