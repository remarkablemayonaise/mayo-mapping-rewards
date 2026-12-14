const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '.env') });

const distribute = require(__dirname + '/src/distribute.js');