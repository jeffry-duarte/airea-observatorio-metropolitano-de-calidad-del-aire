export interface MapPlace {
  latitude: number;
  longitude: number;
  displayName: string;
  type: string;
}

export interface AssistantMapSelection {
  place: MapPlace;
  requestId: number;
}
