// Editable two-story family residence — initial spatial specification.
// Coordinates and dimensions are in meters.
export type ResidenceRoom = {
  name: string;
  x: number;
  y: number;
  w: number;
  d: number;
  access?: string;
  glazing?: boolean;
};

export type ResidenceFloor = {
  name: string;
  height: number;
  rooms: ResidenceRoom[];
};

export const FAMILY_RESIDENCE_FLOORS: readonly ResidenceFloor[] = [
  {
    name: "Ground Floor — Family Residence",
    height: 3.2,
    rooms: [
      {name:"Living room",x:0,y:0,w:5,d:5,glazing:true},
      {name:"Foyer",x:5,y:0,w:3.6,d:3,access:"Living room"},
      {name:"Dining room",x:8.6,y:0,w:4.4,d:5,access:"Foyer",glazing:true},
      {name:"Kitchen",x:8.6,y:5,w:4.4,d:4,access:"Dining room",glazing:true},
      {name:"Guest bedroom",x:0,y:5,w:4,d:4,access:"Living room",glazing:true},
      {name:"Guest bathroom",x:4,y:5,w:2.4,d:3,access:"Guest bedroom"},
      {name:"Stair core",x:6.4,y:5,w:3.6,d:4,access:"Foyer"},
      {name:"Laundry",x:4,y:8,w:2.4,d:2.5,access:"Guest bathroom"}
    ]
  },
  {
    name: "Second Floor — Family Residence",
    height: 3,
    rooms: [
      {name:"Primary bedroom",x:0,y:0,w:5,d:5,glazing:true},
      {name:"Upper hallway",x:5,y:0,w:3.6,d:5,access:"Primary bedroom"},
      {name:"Bedroom 2",x:8.6,y:0,w:4.4,d:5,access:"Upper hallway",glazing:true},
      {name:"Primary ensuite",x:0,y:5,w:4,d:4,access:"Primary bedroom"},
      {name:"Shared bathroom",x:4,y:5,w:2.4,d:3,access:"Upper hallway"},
      {name:"Upper stair landing",x:6.4,y:5,w:3.6,d:4,access:"Upper hallway"},
      {name:"Bedroom 3",x:10,y:5,w:4.4,d:4,access:"Upper stair landing",glazing:true}
    ]
  }
];
