const { expect } = require("chai");
const hre = require("hardhat");
const { decodeAbiParameters, encodeFunctionData, namehash, parseAbi, toHex } = require("viem");
const { packetToBytes } = require("viem/ens");

const PARENT = "backend.eth";
const abi = parseAbi([
  "function text(bytes32 node, string key) view returns (string)",
  "function addr(bytes32 node) view returns (address)",
  "function addr(bytes32 node, uint256 coinType) view returns (bytes)",
]);
const dns = (name) => toHex(packetToBytes(name));
const Q96 = 2n ** 96n;
const AGENT = "0x00000000000000000000000000000000000A9E17";

describe("ApiResolver", () => {
  let resolver, pool, owner, stranger;

  // What an ENS client does: encode the record call, send it through resolve(), decode the answer.
  async function text(name, key) {
    const data = encodeFunctionData({ abi, functionName: "text", args: [namehash(name), key] });
    const out = await resolver.read.resolve([dns(name), data]);
    return decodeAbiParameters([{ type: "string" }], out)[0];
  }
  async function addr(name) {
    const data = encodeFunctionData({ abi: [abi[1]], functionName: "addr", args: [namehash(name)] });
    const out = await resolver.read.resolve([dns(name), data]);
    return decodeAbiParameters([{ type: "address" }], out)[0];
  }

  beforeEach(async () => {
    [owner, stranger] = await hre.viem.getWalletClients();
    const usdc = await hre.viem.deployContract("TestToken", [6]);
    const weth = await hre.viem.deployContract("TestToken", [18]);
    // token0 = USDC, token1 = WETH, 1 ETH = 2500 USDC: raw token1/token0 = 1e18 / 2500e6 = 4e8, sqrt = 2e4
    pool = await hre.viem.deployContract("TestPool", [usdc.address, weth.address, 20000n * Q96]);
    resolver = await hre.viem.deployContract("ApiResolver", [dns(PARENT), owner.account.address, "0x0000000000000000000000000000000000000000"]);
    await resolver.write.setFeed(["eth-usdc", pool.address, false]);
    await resolver.write.setFeed(["usdc-eth", pool.address, true]);
    await resolver.write.setAgent(["research", AGENT, "https://example.org/mcp", "Buys market data"]);
  });

  it("supports the wildcard resolver interface", async () => {
    expect(await resolver.read.supportsInterface(["0x9061b923"])).to.equal(true);
    expect(await resolver.read.supportsInterface(["0x01ffc9a7"])).to.equal(true);
    expect(await resolver.read.supportsInterface(["0xffffffff"])).to.equal(false);
  });

  it("serves a price from the pool, in both directions", async () => {
    expect(await text(`eth-usdc.price.${PARENT}`, "price")).to.equal("2500.000000");
    expect(await text(`usdc-eth.price.${PARENT}`, "price")).to.equal("0.000400");
    expect((await text(`eth-usdc.price.${PARENT}`, "pool")).toLowerCase()).to.equal(pool.address.toLowerCase());
  });

  it("recomputes the price on every call", async () => {
    await pool.write.setSqrtPriceX96([10000n * Q96]); // 1 ETH = 10000 USDC
    expect(await text(`eth-usdc.price.${PARENT}`, "price")).to.equal("10000.000000");
  });

  it("serves an agent's account and card", async () => {
    const name = `research.agents.${PARENT}`;
    expect(await addr(name)).to.equal(AGENT);
    expect(await text(name, "agent-endpoint[mcp]")).to.equal("https://example.org/mcp");
    expect(await text(name, "agent-context")).to.equal("Buys market data");
    expect(await text(name, "balance")).to.equal("0");
  });

  it("answers the multi-coin address call for ETH only", async () => {
    const call = (coin) => encodeFunctionData({ abi: [abi[2]], functionName: "addr", args: [namehash(`research.agents.${PARENT}`), coin] });
    const decode = (out) => decodeAbiParameters([{ type: "bytes" }], out)[0];
    expect(decode(await resolver.read.resolve([dns(`research.agents.${PARENT}`), call(60n)])).toLowerCase()).to.equal(AGENT.toLowerCase());
    expect(decode(await resolver.read.resolve([dns(`research.agents.${PARENT}`), call(0n)]))).to.equal("0x");
  });

  it("lists what exists", async () => {
    expect(await text(`price.${PARENT}`, "list")).to.equal("eth-usdc,usdc-eth");
    expect(await text(`agents.${PARENT}`, "list")).to.equal("research");
    expect(await text(PARENT, "endpoints")).to.equal("price,agents,rep,burners,anon");
  });

  it("stops resolving an agent once it is removed", async () => {
    await resolver.write.setAgent(["trade", stranger.account.address, "", ""]);
    await resolver.write.removeAgent(["research"]);
    expect(await addr(`research.agents.${PARENT}`)).to.equal("0x0000000000000000000000000000000000000000");
    expect(await text(`research.agents.${PARENT}`, "agent-context")).to.equal("");
    expect(await text(`agents.${PARENT}`, "list")).to.equal("trade");
  });

  it("answers nothing for unknown names, other parents and unknown keys", async () => {
    expect(await text(`nope.price.${PARENT}`, "price")).to.equal("");
    expect(await text(`eth-usdc.price.other.eth`, "price")).to.equal("");
    expect(await text(`a.eth-usdc.price.${PARENT}`, "price")).to.equal("");
    expect(await text(`eth-usdc.price.${PARENT}`, "unknown")).to.equal("");
    expect(await addr(`eth-usdc.price.${PARENT}`)).to.equal("0x0000000000000000000000000000000000000000");
  });

  it("lets only the owner change what is served", async () => {
    const asStranger = await hre.viem.getContractAt("ApiResolver", resolver.address, { client: { wallet: stranger } });
    await expect(asStranger.write.setAgent(["evil", AGENT, "", ""])).to.be.rejected;
    await expect(asStranger.write.setFeed(["evil", pool.address, true])).to.be.rejected;
    await expect(asStranger.write.removeAgent(["research"])).to.be.rejected;
    await expect(resolver.write.setFeed(["bad", AGENT, true])).to.be.rejected; // not a contract
  });
});
