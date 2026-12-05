/** 英文版關卡內容型別定義：供 UNIX／Bash／Git 三份英文翻譯檔共用。 */
export interface LevelEn {
  /** 英文關卡名稱 */
  title: string;
  /** 英文劇情台詞，順序與筆數必須與原關卡 level.story 一一對應 */
  story: string[];
  /** 英文冒險筆記線索，順序與筆數必須與原關卡 level.objectives 一一對應（不含指令、路徑或檔名） */
  clues: string[];
  /** 英文過關結語 */
  outro: string;
}
