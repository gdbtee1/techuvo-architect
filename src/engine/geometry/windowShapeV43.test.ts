import {describe,it,expect} from 'vitest';
import {WINDOW_SHAPES_V43, windowPolygonIssueV43, windowWallLocalPointsV43, dragWindowVertexV43,windowPresetV43} from './windowShapeV43';
import type {Opening} from '../../types/architecture';
import {buildShapedWallGeometryV43,solidTrianglesV43} from './shapedWallGeometryV73OR3';
import type {Wall} from '../../types/architecture';
const wall:Wall={id:'w',start:{x:0,y:0},end:{x:6,y:0},height:3,thickness:.2};
const opening:Opening={id:'o',wallId:'w',type:'window',offset:3,width:2,height:1.5,sillHeight:1,shapePoints:windowPresetV43('triangle')};
describe('V43 custom polygon windows',()=>{
  it('accepts all available presets',()=>{
    for(const pts of Object.values(WINDOW_SHAPES_V43))expect(windowPolygonIssueV43(pts)).toBeNull();
  });
  it('rejects self intersections and out of bounds',()=>{
    expect(windowPolygonIssueV43([{x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}])).not.toBeNull();
    expect(windowPolygonIssueV43([{x:0,y:0},{x:1.1,y:0},{x:0,y:1}])).not.toBeNull();
  });
  it('maps vertices to actual cutout coordinates',()=>{
    const pts=windowWallLocalPointsV43(opening);
    expect(pts).toEqual([{x:2,y:1},{x:4,y:1},{x:3,y:2.5}]);
  });
  it('previews valid vertex moves but rejects crossing moves',()=>{
    const pts=dragWindowVertexV43(opening,2,3.2,2.35);
    expect(pts).not.toBeNull();
    expect(dragWindowVertexV43(opening,2,3,0.1)).toBeNull();
  });
  it('cuts the same wall and supplies triangles for colliders',()=>{
    const geo=buildShapedWallGeometryV43(wall,[opening]);
    expect(geo).not.toBeNull();
    const [positions,indices]=solidTrianglesV43(geo!);
    expect(positions.length).toBeGreaterThan(60);
    expect(indices.length%3).toBe(0);
    geo?.dispose();
  });
  it('does not convert doors to polygons or cut curved walls',()=>{
    expect(buildShapedWallGeometryV43({...wall,curveControl:{x:1,y:2}},[opening])).toBeNull();
  });
});
