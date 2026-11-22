const fs = require('fs');
const path = require('path');
const envFile = path.resolve(__dirname, '../apps/web/.env.local');

const envContent = fs.readFileSync(envFile, 'utf8');
const vars = {};
envContent.split(/\r?\n/).forEach((line) => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const idx = trimmed.indexOf('=');
    if (idx > -1) {
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
      vars[k] = v;
    }
  }
});

const { createClient } = require('@supabase/supabase-js');
const url = vars.NEXT_PUBLIC_SUPABASE_URL;
const key = vars.SUPABASE_SERVICE_ROLE_KEY || vars.NEXT_PUBLIC_SUPABASE_ANON_KEY;
console.log('Connecting to:', url);

const supabase = createClient(url, key);

async function check() {
  const { data: schools, error: sErr } = await supabase.from('schools').select('id, name, code');
  if (sErr) console.error('School query err:', sErr.message);
  else console.log('Schools in DB:', schools);

  const { count: studentCount } = await supabase.from('students').select('*', { count: 'exact', head: true });
  console.log('Total students in DB:', studentCount);

  const { count: vehicleCount } = await supabase.from('vehicles').select('*', { count: 'exact', head: true });
  console.log('Total vehicles in DB:', vehicleCount);

  const { count: routeCount } = await supabase.from('routes').select('*', { count: 'exact', head: true });
  console.log('Total routes in DB:', routeCount);
}

check();
