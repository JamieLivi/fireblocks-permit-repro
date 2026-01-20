# Fireblocks EIP-712 Permit Display Issue - Reproduction

Minimal reproduction demonstrating unexpected token display behavior in Fireblocks mobile app when signing EIP-2612 permit messages.

## Summary

When signing an EIP-712 permit for **USDC** tokens, the Fireblocks mobile app displays the amount and token differently than expected:

| Field | Expected | Observed |
|-------|----------|----------|
| Amount | 1.25 | 1250000 |
| Token | USDC | AVAX |
| Display | "1.25 USDC" | "1250000 AVAX" |

We'd like to understand if there's additional configuration needed or if this is a known limitation.

---

## MetaMask Comparison

![MetaMask display](mm1.png)

For reference, MetaMask displays the same permit request as:
- **Spending cap:** 2.3 USDC (correctly formatted with decimals)
- **Token:** Identified as USDC
- **Network:** Avalanche

This suggests the EIP-712 typed data is correctly formatted. MetaMask appears to parse the `verifyingContract` from the domain to look up token metadata.

---

## Screenshots from Fireblocks

### 1. Main Approval Screen

![Main approval screen](IMG_4403.PNG)

The "Approve allowance" screen shows:
- **"To transfer: 1250000 AVAX"**
- We expected: **"1.25 USDC"**

The screen does show "USDC (USD Coin)" below, but the amount displays as AVAX with raw units.

---

### 2. Token Information

![Token info modal](IMG_4404.PNG)

When tapping the token info, Fireblocks shows:
- **Token symbol:** USDC
- **Decimals:** 6
- **Contract:** 0xA0b8...06eB48

This indicates Fireblocks has the correct token metadata available.

---

### 3. Raw EIP-712 Message Payload

![Message payload](IMG_4405.PNG)

The "View payload" screen shows the raw EIP-712 message:
- **Value:** 1250000 (raw uint256)
- **Nonce:** 0
- **Deadline:** 1768932794
- **Spender:** 0xd365f239a85fbff3b74506944e0cad3216699fc2

The raw value `1250000` with 6 decimals equals `1.25` USDC.

---

### 4. EIP-712 Domain

![Domain info](IMG_4406.PNG)

The EIP-712 domain section shows:
- **Name:** USD Coin
- **Version:** 2
- **Chain Id:** 43114 (Avalanche)
- **Verifying Contract:** 0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e

The `verifyingContract` field points to the **Avalanche USDC contract**.

---

## Configuration Tested

We verified the following configuration:

| Configuration Step | Status |
|--------------------|--------|
| USDC added to vault | Done |
| Vault has native + USDC assets | Done |
| Typed Message Policy enabled | Done |

---

## Reproduction Steps

### Prerequisites

1. Fireblocks workspace with WalletConnect enabled
2. Vault account with USDC asset added
3. WalletConnect project ID from https://cloud.reown.com

### Setup

```bash
cp .env.example .env
# Edit .env and add your WalletConnect project ID
bun install
bun run dev
```

### Test

1. Open http://localhost:5173
2. Connect Fireblocks wallet via WalletConnect
3. Select a chain (Avalanche, Ethereum, Polygon, or Arbitrum)
4. Click "Test Permit Signing"
5. Observe the display in Fireblocks mobile app

---

## Multi-Chain Testing

The reproduction supports testing across multiple EVM chains:

| Chain | USDC Contract | Observed Display |
|-------|---------------|------------------|
| Avalanche | `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` | 1250000 AVAX |
| Ethereum | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` | 1250000 ETH |
| Polygon | `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` | 1250000 MATIC |
| Arbitrum | `0xaf88d065e77c8cC2239327C5EDb3A432268e5831` | 1250000 ETH |

The behavior is consistent across all chains tested.

---

## Technical Details

- **Standard:** EIP-2612 permit over EIP-712 typed data
- **Domain name:** "USD Coin"
- **Domain version:** "2"
- **Test amount:** Configurable (screenshots show 1.25 USDC = 1250000 raw)
- **Spender:** `0xD365F239a85FBFF3B74506944E0CAd3216699FC2`

### Dependencies

- Vite + React 19
- @reown/appkit ^1.8.17 (WalletConnect)
- wagmi ^3.3.4 + viem ^2.44.4

---

## References

- [EIP-712: Typed structured data hashing and signing](https://eips.ethereum.org/EIPS/eip-712)
- [EIP-2612: Permit Extension for ERC-20](https://eips.ethereum.org/EIPS/eip-2612)
- [Fireblocks Typed Message Signing](https://developers.fireblocks.com/docs/typed-message-signing-1)
- [Circle USDC Contract Addresses](https://developers.circle.com/stablecoins/docs/usdc-on-main-networks)
