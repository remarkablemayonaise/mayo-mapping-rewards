// Actual code for distribution

const parseString = require('xml2js').parseString;
const Stellar = require('stellar-sdk');
const {Asset, Networks, Memo} = require("stellar-sdk");
const {fetch} = require('undici');

const maxSendAttempts = 5;

let failedEinsteinTransactions = [];
let failedMilkyTransactions = [];

let sourcesFinished = 0;

const settings = require(__dirname + '/../settings.json');

const MilkyProfile = require(__dirname + '/models/milkyProfile.js');
const EinsteinProfile = require(__dirname + '/models/einsteinProfile.js');
const mongo = require(__dirname + "/mongo.js");

const pair = Stellar.Keypair.fromSecret(process.env.PRIVATE_KEY);
const mayoAsset = new Asset("MayoCoin", "GC5TLOYRAEXMHSJ5H3CZYZVT22IZSDANO2COJLSCSVMZZRS7QUPXM6QT");

const stellarServer = new Stellar.Server("https://horizon.stellar.org");
const stellarPassphrase = Networks.PUBLIC;

async function parseMilkyResults() {
    const url =
        "https://milkyway.cs.rpi.edu/milkyway/team_email_list.php?teamid=179619&xml=1";

    const resp = await fetch(url);

    if (!resp.ok) {
        const errorBody = await resp.text();

        console.log("MilkyWay HTTP status:", resp.status);
        console.log("MilkyWay status text:", resp.statusText);
        console.log("MilkyWay response body:");
        console.log(errorBody);

        throw new Error(
            `MilkyWay HTTP error: ${resp.status} ${resp.statusText}`
        );
    }

    const xml = await resp.text();

    console.log("MilkyWay response length:", xml.length);
    console.log("MilkyWay response preview:");
    console.log(xml.substring(0, 500));

    return new Promise((resolve, reject) => {
        parseString(xml, (err, result) => {
            if (err) {
                console.error("MilkyWay XML parsing failed:");
                console.error(err);
                console.error("Raw XML response:");
                console.error(xml);

                return reject(err);
            }

            if (!result?.users?.user) {
                return reject(
                    new Error("MilkyWay XML does not contain users.user")
                );
            }

            resolve(result.users.user);
        });
    });
}

async function sendWithRetry(tokenAmount, toAddress, onAttemptLog) {
    for (let attempt = 0; attempt <= maxSendAttempts; attempt++) {
        if (onAttemptLog) {
            onAttemptLog(attempt);
        }
        const transaction = await BuildTransaction(tokenAmount, toAddress);
        if (!transaction || transaction === true) {
            continue;
        }
        const failed = await sendTransaction(transaction);
        if (!failed) {
            return true;
        }
    }
    return false;
}

async function runMilky() {
    console.log("Running MilkyWay@Home");
    const results = await parseMilkyResults();
    const users = await MilkyProfile.find({});

    for (let i = 0; i < results.length; i++) {
        try {
            const xmlName = results[i].name?.[0] ?? results[i].name;
            const totalCredit = parseFloat(results[i].total_credit?.[0] ?? results[i].total_credit);
            if (!xmlName || Number.isNaN(totalCredit)) {
                continue;
            }

            for (const user of users) {
                if (user.MemberName.includes(xmlName)) {
                    try {
                        const pendingCredits = totalCredit - user.Received;
                        if (pendingCredits > 0) {
                            const rawTokens = pendingCredits * settings.MayoTokenPerPoint;
                            const cappedTokens = Math.min(rawTokens, settings.MaxPayoutOnRun);
                            const formattedAmount = cappedTokens.toFixed(0);
                            const actualTokensSent = parseFloat(formattedAmount);

                            if (actualTokensSent > 0) {
                                console.log("Trying to send MilkyWay@Home: ", user.MemberName, actualTokensSent);
                                user.Earned = totalCredit;

                                const sent = await sendWithRetry(formattedAmount, user.StellarAddy);
                                if (!sent) {
                                    failedMilkyTransactions.push(user.MemberName);
                                    throw new Error(`Failed to send MilkyWay payout to ${user.MemberName}`);
                                }

                                console.log("MilkyWay@Home", user.MemberName, "Success");
                                user.Received += actualTokensSent / settings.MayoTokenPerPoint;
                                await user.save();
                            }
                        }
                    } catch (e) {
                        if (!failedMilkyTransactions.includes(user.MemberName)) {
                            failedMilkyTransactions.push(user.MemberName);
                        }
                        console.log(e);
                    }
                    break;
                }
            }
        } catch (e) {
            console.log(e);
        }
    }

    console.log("Finished MilkyWay@Home");
    checkDone();
}

async function runEinstein() {
    console.log("Running Einstein@Home");
    const einsteinUsers = await EinsteinProfile.find({});

    for (const user of einsteinUsers) {
        try {
            console.log(`User ${user.MemberName}:`);

            if (user.apiID === undefined || user.apiID === null || Number.isNaN(user.apiID)) {
                console.log("invalid should be 6 of these");
                continue;
            }

            const response = await fetch(`https://einsteinathome.org/userw.php?id=${user.apiID}`);
            const text = await response.text();

            let name = "TotallyRandomSecretStringThatShouldNeverBeFound";
            let credits = -1;
            for (const part of text.split('<br/>')) {
                if (part.startsWith('for ')) {
                    name = part.split('for ')[1].split(' ')[0];
                }
                if (part.startsWith('User TotCred: ')) {
                    credits = parseFloat(part.split('User TotCred: ')[1].replaceAll(',', ''));
                }
            }

            for (const matchedUser of einsteinUsers) {
                if (matchedUser.MemberName.includes(name) && credits > 0) {
                    const pendingCredits = credits - matchedUser.Received;
                    if (pendingCredits > 0) {
                        try {
                            const rawTokens = pendingCredits * settings.MayoTokenPerPoint;
                            const cappedTokens = Math.min(rawTokens, settings.MaxPayoutOnRun);
                            const formattedAmount = cappedTokens.toFixed(2);
                            const actualTokensSent = parseFloat(formattedAmount);

                            if (actualTokensSent > 0) {
                                matchedUser.Earned = credits;

                                const sent = await sendWithRetry(
                                    formattedAmount,
                                    matchedUser.StellarAddy,
                                    (attempt) => {
                                        console.log(
                                            "Trying to send Einstein@Home: ",
                                            matchedUser.MemberName,
                                            actualTokensSent,
                                            `(attempt ${attempt + 1})`
                                        );
                                    }
                                );

                                if (!sent) {
                                    failedEinsteinTransactions.push(matchedUser.MemberName);
                                    throw new Error(`Failed to send Einstein payout to ${matchedUser.MemberName}`);
                                }

                                console.log("Einstein@Home", matchedUser.MemberName, "Success");
                                matchedUser.Received += actualTokensSent / settings.MayoTokenPerPoint;
                                await matchedUser.save();
                            }
                        } catch (e) {
                            if (!failedEinsteinTransactions.includes(matchedUser.MemberName)) {
                                failedEinsteinTransactions.push(matchedUser.MemberName);
                            }
                            console.log(e);
                        }
                    }
                    break;
                }
            }
        } catch (e) {
            console.log(e);
        }
    }

    console.log("Finished Einstein@Home");
    checkDone();
}

async function distribute() {
    try {
        console.log("Starting Distribution");
        await runMilky();
        await runEinstein();
    } catch (e) {
        console.log("error", e);
        sourcesFinished = 2;
    }
    checkDone();
    process.exit();
}

async function BuildTransaction(tokenAmount, toAddress) {
    let transaction;
    let fee = await stellarServer.fetchBaseFee();
    if (fee < 500) {
        fee = 500;
    }
    if (settings.OverrideFee) {
        fee = settings.OverrideFeeAmount;
    }
    if (parseFloat(tokenAmount) > 0 && toAddress.startsWith('G') && toAddress.length === 56) {
        try {
            console.log("Sending amount: " + tokenAmount + " to " + toAddress);

            const account = await stellarServer.loadAccount(`${process.env.PUBLIC_KEY}`);

            transaction = new Stellar.TransactionBuilder(
                account,
                {
                    "fee": `${fee}`,
                    "memo": Memo.text('Computing Reward'),
                    "networkPassphrase": `${stellarPassphrase}`,
                    "timebounds": await stellarServer.fetchTimebounds(200),
                }
            ).addOperation(Stellar.Operation.payment({
                destination: toAddress,
                asset: mayoAsset,
                amount: `${tokenAmount}`,
            })).build();
        } catch (error) {
            console.log(error);
            return true;
        }

        transaction.sign(pair);
        return transaction;
    }
    return false;
}

async function sendTransaction(transaction) {
    try {
        const result = await stellarServer.submitTransaction(
            transaction,
            {
                skipMemoRequiredCheck: true
            }
        );
        console.log(result);
        return false;
    } catch (err) {
        console.log(err);
        try {
            if (err.response?.data?.extras) {
                console.log("ERROR: " + JSON.stringify(err.response.data.extras));
                const ex = err.response.data.extras;
                console.log(ex.result_codes.transaction);
                console.log(ex.result_codes.operations);
            } else {
                console.log('Error Retrieving results code');
            }
        } catch (e) {
            console.log("Stellar might be screwed up if you're seeing this");
            console.log(e);
        }
        return true;
    }
}

function checkDone() {
    sourcesFinished++;
    if (sourcesFinished > 2) {
        sourcesFinished = 0;

        console.log('Einstein@Home Done', "Failed Transactions:", failedEinsteinTransactions);
        failedEinsteinTransactions = [];

        console.log("MilkyWay@Home Done", "Failed Transactions:", failedMilkyTransactions);
        failedMilkyTransactions = [];
    }
}

mongo.Start().then(distribute);
