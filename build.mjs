// Junta tudo em uma página só (index.html) e copia para dentro do app de iPhone.
import fs from 'fs'; import { execSync } from 'child_process'; const l = p => fs.readFileSync(p, 'utf8');
fs.writeFileSync('index.html', l('src/pagina.html').replace('/*VERSAO*/', () => l('ios/project.yml').match(/MARKETING_VERSION: "(\d+\.\d+)/)[1]).replace('/*CSS*/', () => l('src/estilo.css')).replace('/*CORE*/', () => l('core.js')).replace('/*APP*/', () => l('src/icones.js') + l('src/cena.js') + l('src/app.js')));
execSync('ios/monta.sh'); console.log(fs.statSync('index.html').size);
