// Experimental editable two-story family residence, V3.
// Coordinates and dimensions are in meters.
export type ResidenceRoom = {
  name: string; x: number; y: number; w: number; d: number;
  access?: string; glazing?: boolean;
};
export type ResidenceFloor = {
  name: string; height: number; rooms: ResidenceRoom[];
};
export const FAMILY_RESIDENCE_FLOORS: readonly ResidenceFloor[] = [
  {
    name: "Ground Floor — Family Residence",
    height: 3.2,
    rooms: [
      {name:"Living room",x:0,y:0,w:6,d:6,access:"Foyer",glazing:true},
      {name:"Foyer",x:6,y:0,w:2,d:4},
      {name:"Dining room",x:8,y:0,w:8,d:4,access:"Foyer",glazing:true},
      {name:"Kitchen",x:12,y:4,w:4,d:5,access:"Dining room",glazing:true},
      {name:"Guest bedroom",x:0,y:6,w:6,d:6,access:"Ground hallway",glazing:true},
      {name:"Ground hallway",x:6,y:4,w:2,d:8,access:"Foyer"},
      {name:"Stair core",x:8,y:4,w:4,d:4,access:"Ground hallway"},
      {name:"Guest bathroom",x:8,y:8,w:4,d:3,access:"Ground hallway"},
      {name:"Laundry",x:12,y:9,w:4,d:3,access:"Kitchen"},
    ]
  },
  {
    name: "Second Floor — Family Residence",
    height: 3.0,
    rooms: [
      {name:"Primary ensuite",x:0,y:0,w:4,d:3,access:"Primary bedroom"},
      {name:"Primary bedroom",x:0,y:3,w:6,d:5,access:"Upper hallway",glazing:true},
      {name:"Bedroom 2",x:0,y:8,w:6,d:4,access:"Upper hallway",glazing:true},
      {name:"Upper hallway",x:6,y:0,w:2,d:12},
      {name:"Bedroom 3",x:8,y:0,w:8,d:4,access:"Upper hallway",glazing:true},
      {name:"Stair core",x:8,y:4,w:4,d:4,access:"Upper hallway"},
      {name:"Shared bathroom",x:8,y:8,w:4,d:4,access:"Upper hallway"},
    ]
  },
];
