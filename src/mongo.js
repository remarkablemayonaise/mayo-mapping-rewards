const mongoose = require('mongoose');
const { isMainThread, parentPort } = require('worker_threads');

async function MakeConnection() {
    try {
        mongoose.connection.once('open', () => {
            console.log('MongoDB connection ready!');
        });

        mongoose.connection.on('error', (err) => {
            console.error(err);
        })

        async function CTMongo() {
            return await mongoose.connect(process.env.MONGO_URL, {});
        }

        return await CTMongo()
    } catch (e) {
        console.log(e)
    }
}

async function Start() {
    return await MakeConnection()
}


module.exports = { Start, mongoose }


