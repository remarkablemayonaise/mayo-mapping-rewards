// Not currently used.

const { isMainThread, parentPort } = require('worker_threads');

const oneHour = 1000 * 60 * 60;
const oneMinute = 1000 * 60;
const settings = require(__dirname + '/../settings.json');

if (!isMainThread) {
    begin().then()
}


async function begin() {

    let currentHour = new Date(Date.now()).getHours();
    let currentMinute = new Date(Date.now()).getMinutes();
    let timeTillTwelve = ((23 - currentHour) * oneHour) + ((60 - currentMinute) * oneMinute)
    console.log("Next Mayo Check in: " + ((timeTillTwelve / 1000) / 60) / 60 + " hours");

    // parentPort.postMessage("distribute");
    return await new Promise((resolve, reject) => {
        setTimeout(async () => {
            setInterval(() => {
                parentPort.postMessage("distribute")
            }, settings.PayoutIntervalInHours * oneHour);
            resolve(true);
        }, timeTillTwelve);
    });
}