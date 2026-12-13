/* Prices displayed in game screenshots, converted to gold (the display rounds).
 * Add future screenshots as rows; never derive or duplicate them as observations.
 * Columns: stat index, current level, game button count, displayed gold.
 */
(function (root) {
  const rows = [
    [0,1060,1,44000], [0,1060,10,446900], [0,1060,100,5100000],
    [1,980,1,34700], [1,980,10,352000], [1,980,100,4000000],
    [2,285,1,345700], [2,285,10,3700000], [2,285,100,79100000],
    [3,272,1,127100], [3,272,10,1300000], [3,272,100,24300000],
    [0,1020,10,396600], [1,951,10,322900], [2,284,10,3600000],
    [1,999,1,36700], [0,1061,1,44200], [1,1000,1,36800]
  ];
  if (typeof module === 'object' && module.exports) module.exports = rows;
  else root.StackUpgradeObservations = rows;
})(globalThis);
