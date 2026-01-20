import { arbitrum, avalanche, mainnet, polygon } from "@reown/appkit/networks";
import {
	createAppKit,
	useAppKitAccount,
	useAppKitConnections,
	useDisconnect,
} from "@reown/appkit/react";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useState } from "react";
import { http, parseUnits } from "viem";
import { useSignTypedData, WagmiProvider } from "wagmi";

const queryClient = new QueryClient();
const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "";

const metadata = {
	name: "Permit Repro",
	description: "Minimal reproduction of Fireblocks permit display issue",
	url: "http://localhost:5173",
	icons: [],
};

const networks = [avalanche, mainnet, polygon, arbitrum];
const avalancheRpcUrl = import.meta.env.VITE_AVALANCHE_RPC_URL;
console.log("🚀 ~ avalancheRpcUrl:", avalancheRpcUrl)

const wagmiAdapter = new WagmiAdapter({
	networks,
	projectId,
	...(avalancheRpcUrl && {
		transports: {
			[avalanche.id]: http(avalancheRpcUrl),
		},
	}),
});

createAppKit({
	adapters: [wagmiAdapter],
	networks: [avalanche, mainnet, polygon, arbitrum],
	projectId,
	metadata,
	debug: true,
	features: {
		analytics: true,
	},
	...(avalancheRpcUrl && {
		customRpcUrls: {
			[`eip155:${avalanche.id}` as const]: [{ url: avalancheRpcUrl }],
		},
	}),
});

function AppKitProvider({ children }: { children: ReactNode }) {
	return (
		<WagmiProvider config={wagmiAdapter.wagmiConfig}>
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		</WagmiProvider>
	);
}

// Circle USDC contracts across chains
// All use EIP-2612 permit with 6 decimals
// https://developers.circle.com/stablecoins/docs/usdc-on-main-networks
const CHAIN_CONFIGS = {
	avalanche: {
		name: "Avalanche",
		chainId: 43114,
		nativeSymbol: "AVAX",
		usdc: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
		// https://snowtrace.io/address/0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E
		domainName: "USD Coin",
		domainVersion: "2",
	},
	ethereum: {
		name: "Ethereum",
		chainId: 1,
		nativeSymbol: "ETH",
		usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
		// https://etherscan.io/address/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48
		domainName: "USD Coin",
		domainVersion: "2",
	},
	polygon: {
		name: "Polygon",
		chainId: 137,
		nativeSymbol: "MATIC",
		usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
		// https://polygonscan.com/address/0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359
		// Note: This is native USDC, not bridged USDC.e
		domainName: "USD Coin",
		domainVersion: "2",
	},
	arbitrum: {
		name: "Arbitrum",
		chainId: 42161,
		nativeSymbol: "ETH",
		usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
		// https://arbiscan.io/address/0xaf88d065e77c8cC2239327C5EDb3A432268e5831
		// Note: This is native USDC, not bridged USDC.e
		domainName: "USD Coin",
		domainVersion: "2",
	},
} as const;

type ChainKey = keyof typeof CHAIN_CONFIGS;

function PermitTest() {
	const [selectedChain, setSelectedChain] = useState<ChainKey>("avalanche");
	const { address, isConnected } = useAppKitAccount();
	const { connections } = useAppKitConnections();
	const { disconnect } = useDisconnect();

	const walletName = connections[0]?.name ?? "Unknown";
	const { mutateAsync: signTypedData, isPending } = useSignTypedData();

	const config = CHAIN_CONFIGS[selectedChain];

	const testPermit = async () => {
		if (!address) return;

		// EIP-712 domain separator: https://eips.ethereum.org/EIPS/eip-712
		// Values must match what the token contract returns from name(), version()
		const domain = {
			name: config.domainName,
			version: config.domainVersion,
			chainId: config.chainId,
			verifyingContract: config.usdc as `0x${string}`,
		};

		// EIP-2612 permit message: https://eips.ethereum.org/EIPS/eip-2612
		const message = {
			owner: address as `0x${string}`,
			spender: "0xD365F239a85FBFF3B74506944E0CAd3216699FC2" as `0x${string}`,
			value: parseUnits("2.30", 6), // 2300000 = 2.30 USDC
			nonce: 0n, // Should be fetched from contract.nonces(owner)
			deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
		};

		console.log("=== Permit Request ===");
		console.log("Chain:", config.name);
		console.log("Domain:", domain);
		console.log("Message:", {
			...message,
			value: message.value.toString(),
			deadline: message.deadline.toString(),
		});
		console.log("Expected display: 2.30 USDC");
		console.log(`Actual display: 2300000 ${config.nativeSymbol} (bug)`);
		console.log("======================");

		try {
			// signTypedData: https://wagmi.sh/react/api/hooks/useSignTypedData
			// Permit type structure: https://viem.sh/circle-usdc/guides/paymaster
			await signTypedData({
				domain,
				types: {
					Permit: [
						{ name: "owner", type: "address" },
						{ name: "spender", type: "address" },
						{ name: "value", type: "uint256" },
						{ name: "nonce", type: "uint256" },
						{ name: "deadline", type: "uint256" },
					],
				},
				primaryType: "Permit",
				message,
			});
			alert("Signed! (You can deny - this is just for testing display)");
		} catch (e) {
			console.log("Signing cancelled or failed:", e);
		}
	};

	return (
		<div style={{ padding: 40, fontFamily: "system-ui", maxWidth: 800 }}>
			<h1>Fireblocks Permit Display Bug Repro</h1>

			<div style={{ marginBottom: 20 }}>
				<w3m-button />
			</div>

			{isConnected && (
				<>
					<div style={{ marginBottom: 20 }}>
						<strong>Select Chain:</strong>
						<div
							style={{
								display: "flex",
								gap: 8,
								marginTop: 8,
								flexWrap: "wrap",
							}}
						>
							{(Object.keys(CHAIN_CONFIGS) as ChainKey[]).map((key) => (
								<button
									type="button"
									key={key}
									onClick={() => setSelectedChain(key)}
									style={{
										padding: "8px 16px",
										fontSize: 14,
										background: selectedChain === key ? "#0066cc" : "#e0e0e0",
										color: selectedChain === key ? "white" : "black",
										border: "none",
										borderRadius: 4,
										cursor: "pointer",
									}}
								>
									{CHAIN_CONFIGS[key].name}
								</button>
							))}
						</div>
					</div>

					<div
						style={{
							background: "#f5f5f5",
							padding: 20,
							borderRadius: 8,
							marginBottom: 20,
						}}
					>
						<p>
							<strong>Wallet:</strong> {walletName}
						</p>
						<p>
							<strong>Connected:</strong> {address}
						</p>
						<p>
							<strong>Chain:</strong> {config.name} ({config.chainId})
						</p>
						<p>
							<strong>USDC Contract:</strong>{" "}
							<code style={{ fontSize: 12 }}>{config.usdc}</code>
						</p>
						<p>
							<strong>Domain:</strong> {config.domainName} v
							{config.domainVersion}
						</p>
						<p>
							<strong>Test Amount:</strong> 2.30 USDC (raw: 2300000)
						</p>
					</div>

					<button
						onClick={testPermit}
						disabled={isPending}
						style={{
							padding: "12px 24px",
							fontSize: 16,
							cursor: isPending ? "wait" : "pointer",
							marginRight: 10,
						}}
					>
						{isPending ? "Check Fireblocks..." : "Test Permit Signing"}
					</button>

					<button
						onClick={() => disconnect()}
						style={{ padding: "12px 24px", fontSize: 16 }}
					>
						Disconnect
					</button>

					<div style={{ marginTop: 30, color: "#666" }}>
						<h3>Expected Behavior</h3>
						<p>Fireblocks should display: "2.30 USDC"</p>

						<h3>Actual Behavior (Bug)</h3>
						<p>Fireblocks displays: "2300000 {config.nativeSymbol}"</p>

						<h3>Issue</h3>
						<p>
							Fireblocks does not parse the EIP-712 domain's verifyingContract
							to identify the token, and does not apply decimals. It shows raw
							value with native token symbol.
						</p>
					</div>
				</>
			)}
		</div>
	);
}

export default function App() {
	return (
		<AppKitProvider>
			<PermitTest />
		</AppKitProvider>
	);
}
