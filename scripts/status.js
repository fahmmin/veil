// Prints what is deployed and how the deployer stands. Run: npx hardhat run scripts/status.js --network sepolia
const hre = require("hardhat");
const { formatEther, keccak256, toHex } = require("viem");

(async () => {
  const d = require(`../deployments/${hre.network.name}.json`);
  const pub = await hre.viem.getPublicClient();
  const resolver = await hre.viem.getContractAt("ApiResolver", d.resolver);
  console.log("owner balance", formatEther(await pub.getBalance({ address: d.owner })), "nonce", await pub.getTransactionCount({ address: d.owner }));
  for (const label of ["research", "trade"]) {
    const account = await resolver.read.accountOf([keccak256(toHex(label))]);
    console.log(label, account, formatEther(await pub.getBalance({ address: account })));
  }
  console.log("agent key balance", formatEther(await pub.getBalance({ address: d.agentKey })));
})();
