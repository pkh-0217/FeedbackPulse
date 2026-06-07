export interface Comment {
  id: string; // topLevelComment.id — 유튜브 댓글 딥링크(&lc=)용
  text: string; // textOriginal 기준
  likeCount: number;
}

export interface VideoMeta {
  videoId: string;
  title: string;
  channelTitle: string;
  commentCount: number; // statistics.commentCount
  thumbnailUrl: string; // i.ytimg.com/vi/{id}/mqdefault.jpg
}
