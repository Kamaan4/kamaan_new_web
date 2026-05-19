import bcrypt from 'bcryptjs';

const hash = '$2b$10$8oD9k.d.CaRRYu97bqLwOuxG.5Xls8XO2O8ufnsNVS159Ir16BR1.';

async function main() {
  for (const pw of ['Admin@12345', 'admin', 'password']) {
    console.log(pw, await bcrypt.compare(pw, hash));
  }
}

main();
