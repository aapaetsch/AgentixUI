/* global __dirname, process, Buffer, console */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=fs.realpathSync(path.resolve(__dirname,'../..')),dir=path.join(__dirname,'release'),sha=(bytes,algorithm='sha256',encoding='hex')=>crypto.createHash(algorithm).update(bytes).digest(encoding);
function verify(){
 const raw=fs.readFileSync(path.join(dir,'receipt.json'));assert.equal(sha(raw),'0d926338b4cb8bc079b7984b9a56ec098d65e3833a9d53326853507d231d5e64');const receipt=JSON.parse(raw);
 assert.equal(receipt.name,'aapaetsch-charts-market');assert.equal(receipt.version,require(path.join(root,'charts-market/package.json')).version);
 if(process.env.GITHUB_ACTIONS==='true'){assert.equal(process.env.GITHUB_REPOSITORY,'aapaetsch/AgentixUI');assert(['charts-market-v'+receipt.version,'charts-market-stage-v'+receipt.version].includes(process.env.GITHUB_REF_NAME));}
 for(const ancestor of [receipt.earningsBase,receipt.densitySource])cp.execFileSync('git',['merge-base','--is-ancestor',ancestor,'HEAD'],{cwd:root});
 for(const[file,digest]of Object.entries(receipt.sourceHashes)){assert(!file.includes('..')&&!path.isAbsolute(file)&&!fs.lstatSync(path.join(root,file)).isSymbolicLink(),file);assert.equal(sha(Buffer.from(fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n'))),digest,file);}
 assert.equal(sha(fs.readFileSync(path.join(dir,'reviewed-source.tar.gz'))),receipt.sourceSha256);
 const archive=path.join(dir,receipt.filename),bytes=fs.readFileSync(archive);assert.equal(bytes.length,receipt.size);assert.equal(sha(bytes),receipt.sha256);assert.equal('sha512-'+sha(bytes,'sha512','base64'),receipt.integrity);
 const members=cp.execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/).sort();assert.deepEqual(members,receipt.files.map(item=>'package/'+item.path).sort());
 const metadata=JSON.parse(cp.execFileSync('tar',['-xOzf',archive,'package/package.json'],{encoding:'utf8'}));assert.equal(metadata.version,receipt.version);assert.deepEqual(metadata.exports,require(path.join(root,'charts-market/package.json')).exports);assert.equal(metadata.peerDependencies['aapaetsch-ui-kit'],'>=0.2.0-beta.3-drawing-portals.1');
 fs.copyFileSync(archive,path.join(root,'.icon-validation/artifacts',receipt.filename));
 const evidencePath=path.join(root,'docs/evidence/icons-artifacts.json'),evidence=JSON.parse(fs.readFileSync(evidencePath)),item=evidence.packages.find(item=>item.name===receipt.name);assert(item);
 Object.assign(item,{sha256:receipt.sha256,integrity:receipt.integrity,size:receipt.size,unpackedSize:receipt.unpackedSize,fileCount:receipt.fileCount,files:receipt.files.map(item=>item.path),reviewedReceiptSha256:sha(raw)});
 fs.writeFileSync(evidencePath,JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({version:receipt.version,sha256:receipt.sha256,sourceVerified:true,baseline:receipt.baseline.version}));
 return receipt;
}
module.exports={verify};if(require.main===module)verify();
