// Regenerates docs/METRICS.md from the scoring modules (src/docs/metricDefinitions.ts). Run after changing a metric.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
 const {metricEntries,renderMetricsDocument,METRIC_FOLDERS}=await server.ssrLoadModule('/src/docs/metricDefinitions.ts');
 const modules=[];
 for(const folder of METRIC_FOLDERS)for(const file of (await readdir(folder)).filter(f=>f.endsWith('.ts')&&!f.endsWith('.test.ts')).sort())modules.push({path:`${folder}/${file}`,source:await readFile(`${folder}/${file}`,'utf8')});
 const document=renderMetricsDocument(metricEntries(modules));
 await writeFile('docs/METRICS.md',document);
 console.log(`docs/METRICS.md: ${metricEntries(modules).length} metrics`);
}finally{await server.close();}
