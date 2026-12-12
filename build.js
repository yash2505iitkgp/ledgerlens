const fs=require('node:fs');
const html=fs.readFileSync('shell.html','utf8');
const payload=['engine.js','fixture.js','app.js'].map(p=>'<script>\n'+fs.readFileSync(p,'utf8')+'\n</script>').join('\n');
fs.writeFileSync('index.html',html.replace('<!-- PAYLOAD -->',()=>payload));
