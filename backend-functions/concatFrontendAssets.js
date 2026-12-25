import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Deterministic build without platform-specific shell redirection or external bundlers.
for (const [directory, extension, destination] of [
    ['frontend-assets/js', '.js', 'public/frontend-functions.min.js'],
    ['frontend-assets/css', '.css', 'public/styles.min.css']
]) {
    const active = extension === '.js' ? ['addEmissionToggleToButtons.js', 'autocompleteAddress.js', 'dataOverviewChartjs.js', 'showLocationMap.js'] : ['styles.css'];
    const available = await readdir(directory);
    const files = active.filter(name => available.includes(name)).sort();
    if (files.length !== active.length) throw new Error('Missing frontend assets');
    const content = await Promise.all(files.map(name => readFile(path.join(directory, name), 'utf8')));
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, content.join(extension === '.js' ? '\n;\n' : '\n\n'));
    console.log(`Built ${destination} (${files.length} files)`);
}
