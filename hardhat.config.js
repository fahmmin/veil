require("@nomicfoundation/hardhat-toolbox-viem");
try { process.loadEnvFile(); } catch {} // .env is optional

/** @type {import("hardhat/config").HardhatUserConfig} */
module.exports = {
  solidity: { version: "0.8.28", settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } } },
  sourcify: { enabled: true }, // source verification without an API key
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
      accounts: process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [],
    },
  },
};
