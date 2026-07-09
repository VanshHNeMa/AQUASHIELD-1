const fetch = require("node-fetch");

async function addCases() {
  for (let i = 0; i < 30; i++) {
    const res = await fetch("http://localhost:8000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "Dibrugarh Town",
        district: "Dibrugarh",
        symptoms: ["fever", "vomiting"],
        ph: 7.1 + Math.random(),
        turbidity: 3,
        tds: 120,
        chlorine: 0.4,
        fluoride: 0.2,
        nitrate: 1.1,
        coliform: 5,
        temperature: 24
      })
    });

    console.log(await res.json());
  }
}

addCases();
