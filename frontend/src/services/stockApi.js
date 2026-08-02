const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;

if (!rawApiBaseUrl?.trim()) {
	throw new Error(
		'Missing VITE_API_BASE_URL. No localhost fallback is provided. Set it in your frontend environment (e.g. .env) before building/running.'
	);
}

const API_BASE_URL = rawApiBaseUrl.trim();

export const MOCK_STOCKS = [
	{ ticker: 'AAPL', name: 'Apple Inc.', price: 182.52, high: 184.1, low: 180.77, volume: 58234000, delta: 1.45 },
	{ ticker: 'NVDA', name: 'NVIDIA Corp.', price: 875.12, high: 882.4, low: 861.2, volume: 39122000, delta: 4.21 },
	{ ticker: 'TSLA', name: 'Tesla Inc.', price: 171.05, high: 174.9, low: 168.44, volume: 44118000, delta: -2.18 },
	{ ticker: 'MSFT', name: 'Microsoft Corp.', price: 420.55, high: 423.8, low: 417.9, volume: 26843000, delta: -0.12 }
];

const fallbackToMockStocks = (stocks) => (Array.isArray(stocks) && stocks.length > 0 ? stocks : MOCK_STOCKS);

const authHeaders = (token) => ({
	'Content-Type': 'application/json',
	Authorization: `Bearer ${token}`
});

const parseErrorMessage = async (response) => {
	const body = await response.json().catch(() => ({}));
	return body?.details?.join?.(', ') || body?.error || `Request failed (${response.status})`;
};

export async function getApiInfo() {
	const response = await fetch(`${API_BASE_URL}`);

	if (!response.ok) {
		throw new Error(`Failed to load API info (${response.status})`);
	}

	return response.json();
}

export async function getStocks(asOf) {
	try {
		const params = new URLSearchParams();

		if (asOf) {
			params.set('asOf', new Date(asOf).toISOString().slice(0, 10));
		}

		const query = params.toString() ? `?${params.toString()}` : '';
		const response = await fetch(`${API_BASE_URL}/stocks${query}`);

		if (!response.ok) {
			throw new Error(`Failed to load stocks (${response.status})`);
		}

		const stocks = await response.json();
		return fallbackToMockStocks(stocks);
	} catch {
		return MOCK_STOCKS;
	}
}

export async function saveStock(stockPayload) {
	const response = await fetch(`${API_BASE_URL}/stocks`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(stockPayload)
	});

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(errorBody?.details || errorBody?.error || `Failed to save stock (${response.status})`);
	}

	return response.json();
}

// Everything below requires an authenticated token — none of it accepts
// a userId, since the backend derives that from the token itself.

export async function getPortfolio(token) {
	const response = await fetch(`${API_BASE_URL}/portfolio`, {
		headers: authHeaders(token)
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

async function executeTradeRequest(token, side, ticker, quantity) {
	const response = await fetch(`${API_BASE_URL}/trade/${side}`, {
		method: 'POST',
		headers: authHeaders(token),
		body: JSON.stringify({ ticker, quantity })
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

export const buyStock = (token, ticker, quantity) => executeTradeRequest(token, 'buy', ticker, quantity);
export const sellStock = (token, ticker, quantity) => executeTradeRequest(token, 'sell', ticker, quantity);

export async function advanceSimDay(token, days = 1) {
	const response = await fetch(`${API_BASE_URL}/simulator/next-day`, {
		method: 'POST',
		headers: authHeaders(token),
		body: JSON.stringify({ days })
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Restarts the simulation at a new start date — wipes holdings/transactions
// and restores starting cash. The caller is responsible for confirming
// this with the user before calling it; this function doesn't ask again.
export async function resetSimulation(token, startDate) {
	const response = await fetch(`${API_BASE_URL}/simulator/reset`, {
		method: 'POST',
		headers: authHeaders(token),
		body: JSON.stringify({ startDate })
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Public — no auth needed, used by the Home page. asOf anchors the
// 30-day window; pass the logged-in user's simDate so it moves with
// their simulation, or omit it to get the dataset's latest window.
// Returns both gainers and losers from one call.
export async function getMarketMovers(asOf, limit = 5) {
	const params = new URLSearchParams({ limit: String(limit) });

	if (asOf) {
		params.set('asOf', new Date(asOf).toISOString().slice(0, 10));
	}

	const response = await fetch(`${API_BASE_URL}/stocks/market-movers?${params.toString()}`);

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Public — no auth needed. Deep-dive on one ticker: returns, 52-week
// range, current stats. asOf works the same as getMarketMovers.
export async function getStockAnalysis(ticker, asOf) {
	const params = new URLSearchParams();

	if (asOf) {
		params.set('asOf', new Date(asOf).toISOString().slice(0, 10));
	}

	const query = params.toString() ? `?${params.toString()}` : '';
	const response = await fetch(`${API_BASE_URL}/stocks/${encodeURIComponent(ticker)}/analysis${query}`);

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Public — no auth needed. Community-wide activity stats for the Home page.
export async function getSimulatorStats() {
	const response = await fetch(`${API_BASE_URL}/simulator/stats`);

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Public — no auth needed. Daily close series for one ticker over a
// range, for the Analysis page chart.
export async function getStockHistory(ticker, range, asOf) {
	const params = new URLSearchParams({ range });

	if (asOf) {
		params.set('asOf', new Date(asOf).toISOString().slice(0, 10));
	}

	const response = await fetch(`${API_BASE_URL}/stocks/${encodeURIComponent(ticker)}/history?${params.toString()}`);

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

// Everything below requires an authenticated token.

export async function getWatchlist(token, asOf) {
	const params = new URLSearchParams();

	if (asOf) {
		params.set('asOf', new Date(asOf).toISOString().slice(0, 10));
	}

	const query = params.toString() ? `?${params.toString()}` : '';
	const response = await fetch(`${API_BASE_URL}/watchlist${query}`, {
		headers: authHeaders(token)
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

export async function addToWatchlist(token, ticker) {
	const response = await fetch(`${API_BASE_URL}/watchlist`, {
		method: 'POST',
		headers: authHeaders(token),
		body: JSON.stringify({ ticker })
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

export async function removeFromWatchlist(token, ticker) {
	const response = await fetch(`${API_BASE_URL}/watchlist/${encodeURIComponent(ticker)}`, {
		method: 'DELETE',
		headers: authHeaders(token)
	});

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response));
	}

	return response.json();
}

export { API_BASE_URL };