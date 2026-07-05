const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

let allowedUsers = [644265574, 5211910606, 987654321]; 

let currentPayouts = { 
    status: "ONLINE", 
    timestamp: Date.now(),
    categories: {
        currencies: [
            { name: "EUR/USD OTC", payout: "82%" },
            { name: "GBP/USD OTC", payout: "88%" },
            { name: "USD/JPY OTC", payout: "79%" },
            { name: "AUD/USD OTC", payout: "85%" },
            { name: "EUR/USD", payout: "51%" },
            { name: "GBP/USD", payout: "49%" },
            { name: "USD/JPY", payout: "44%" }
        ],
        crypto: [
            { name: "Bitcoin OTC", payout: "92%" },
            { name: "Ethereum OTC", payout: "89%" },
            { name: "Bitcoin", payout: "62%" }
        ],
        commodities: [
            { name: "Gold OTC", payout: "86%" },
            { name: "Silver OTC", payout: "86%" }
        ],
        stocks: [
            { name: "Apple OTC", payout: "92%" },
            { name: "Tesla OTC", payout: "81%" }
        ],
        indices: [
            { name: "US100 OTC", payout: "51%" },
            { name: "SP500 OTC", payout: "51%" }
        ]
    }
};

app.get('/', (req, res) => {
    res.send('<h1>VIP COMMUNITY PRO AI Backend Running</h1>');
});

app.get('/api/check-access', (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(400).json({ allowed: false });
    const isAllowed = allowedUsers.some(id => String(id) === String(userId));
    res.json({ allowed: isAllowed });
});

app.get('/api/payouts', (req, res) => {
    res.json(currentPayouts);
});

app.post('/api/update-payouts', (req, res) => {
    const { data } = req.body;
    if (!data) return res.status(400).json({ success: false });
    
    currentPayouts = {
        status: "ONLINE",
        timestamp: Date.now(),
        categories: data
    };
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});
