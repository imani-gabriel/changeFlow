import Decimal from 'decimal.js';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { TransactionModel } from '../models/transaction.model.ts';
import type { DashboardSummary, FluxJourSerie, VolumeDeviseJour } from '../../src/types/exchange.ts';

export class DashboardService {
  static getSummary(idOrganisation = 1): DashboardSummary {
    const devises = DeviseModel.findAll(true);
    const todayTxs = TransactionModel.findTodayTransactions(idOrganisation);
    const latest5 = TransactionModel.findAll({ idOrganisation, limit: 5, onlyValid: true });
    const tauxActifs = TauxModel.findAllActivePairs();
    const last7DaysTxs = TransactionModel.findLastDaysTransactions(7, idOrganisation);
    const todayDate = TransactionModel.getSqlTodayDate();
    const totalGlobal = TransactionModel.countValid(idOrganisation);

    // Agrégation décimale exacte des volumes du jour par devise
    const volumeMap = new Map<
      number,
      {
        devise: (typeof devises)[number];
        entrees: Decimal;
        sorties: Decimal;
        ops: number;
      }
    >();

    for (const d of devises) {
      volumeMap.set(d.id_devise, {
        devise: d,
        entrees: new Decimal(0),
        sorties: new Decimal(0),
        ops: 0,
      });
    }

    for (const tx of todayTxs) {
      const srcEntry = volumeMap.get(tx.id_devise_source);
      if (srcEntry) {
        srcEntry.entrees = srcEntry.entrees.plus(new Decimal(tx.montant_source));
        srcEntry.ops += 1;
      }
      const dstEntry = volumeMap.get(tx.id_devise_cible);
      if (dstEntry) {
        dstEntry.sorties = dstEntry.sorties.plus(new Decimal(tx.montant_cible));
        if (tx.id_devise_cible !== tx.id_devise_source) {
          dstEntry.ops += 1;
        }
      }
    }

    const volumes_aujourd_hui: VolumeDeviseJour[] = Array.from(volumeMap.values()).map((entry) => ({
      id_devise: entry.devise.id_devise,
      code_devise: entry.devise.code_devise,
      nom_devise: entry.devise.nom_devise,
      symbole: entry.devise.symbole,
      total_entrees: entry.entrees.toFixed(2),
      total_sorties: entry.sorties.toFixed(2),
      nombre_operations: entry.ops,
    }));

    // Construction de la série des 7 derniers jours pour le graphique analytique
    const baseDate = new Date(`${todayDate}T12:00:00`);
    const daysMap = new Map<string, FluxJourSerie>();
    const dayFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit' });

    for (let i = 6; i >= 0; i--) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const key = `${yyyy}-${mm}-${dd}`;
      daysMap.set(key, {
        jour: key,
        label: dayFormatter.format(d),
        nombre_operations: 0,
        volumes_par_devise: {},
      });
    }

    for (const tx of last7DaysTxs) {
      const dayKey = tx.date_transaction.slice(0, 10);
      const bucket = daysMap.get(dayKey);
      if (bucket) {
        bucket.nombre_operations += 1;
        const prev = bucket.volumes_par_devise[tx.code_source] ?? 0;
        bucket.volumes_par_devise[tx.code_source] = Number(
          new Decimal(prev).plus(new Decimal(tx.montant_source)).toFixed(2)
        );
      }
    }

    return {
      date_jour: todayDate,
      total_operations_jour: todayTxs.length,
      total_operations_global: totalGlobal,
      volumes_aujourd_hui,
      dernieres_transactions: latest5,
      taux_actifs: tauxActifs,
      serie_7_jours: Array.from(daysMap.values()),
    };
  }
}
