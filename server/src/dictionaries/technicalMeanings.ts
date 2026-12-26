import { signalMeanings } from './technicalSignalMeanings';
import { machineMeanings } from './technicalMachineMeanings';
import { electronicMeanings } from './technicalElectronicMeanings';
import { imageMeanings } from './technicalImageMeanings';
import { softwareMeanings } from './technicalSoftwareMeanings';
import { metrologyMeanings } from './technicalMetrologyMeanings';

// 用語の意味を検索するための見出し。表記違いは一つの語義にまとめる。
// 同じ語でも異なる分野で役割が変わる場合は、分野ごとに説明を分ける。
export const technicalMeanings: readonly {
  term: string;
  domain: string;
  description: string;
  aliases?: readonly string[];
}[] = [
  ...signalMeanings,
  ...machineMeanings,
  ...electronicMeanings,
  ...imageMeanings,
  ...softwareMeanings,
  ...metrologyMeanings
];
