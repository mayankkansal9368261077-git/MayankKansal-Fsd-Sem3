const roundMoney = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const toPaise = (value) => Math.round(roundMoney(value) * 100);
const fromPaise = (paise) => roundMoney(paise / 100);

module.exports = { roundMoney, toPaise, fromPaise };
