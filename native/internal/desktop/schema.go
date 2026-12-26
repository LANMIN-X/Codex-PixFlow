package desktop

import (
	"maps"
	"slices"
)

var stringSchema = M{"type": "string"}
var intSchema = M{"type": "integer"}
var boolSchema = M{"type": "boolean"}

func objectSchema(props M) M {
	return M{"type": "object", "properties": props, "required": slices.Sorted(maps.Keys(props)), "additionalProperties": false}
}
func arraySchema(item M) M    { return M{"type": "array", "items": item} }
func enum(values ...string) M { return M{"type": "string", "enum": values} }
func flatSchema() M {
	return objectSchema(M{"supported": boolSchema, "background": stringSchema, "items": arraySchema(objectSchema(M{"kind": enum("rect", "ellipse", "text"), "x": intSchema, "y": intSchema, "w": intSchema, "h": intSchema, "color": stringSchema, "radius": intSchema, "text": stringSchema, "size": intSchema, "weight": intSchema, "align": enum("left", "center", "right"), "ellipsis": boolSchema}))})
}
func wireSchema() M {
	item := objectSchema(M{"kind": enum("panel", "button", "image", "icon", "line", "title", "heading", "body", "caption"), "text": stringSchema, "color": stringSchema, "x": intSchema, "y": intSchema, "w": intSchema, "h": intSchema, "size": intSchema, "weight": intSchema})
	return objectSchema(M{"direction": stringSchema, "items": merge(arraySchema(item), M{"minItems": 1, "maxItems": 160})})
}
func recreateSchema() M {
	box := objectSchema(M{"left": intSchema, "top": intSchema, "right": intSchema, "bottom": intSchema})
	cell := objectSchema(M{"row": intSchema, "col": intSchema, "detail": stringSchema, "text": arraySchema(stringSchema)})
	module := objectSchema(M{"name": stringSchema, "box": box, "rows": intSchema, "cols": intSchema, "detail": stringSchema, "cells": arraySchema(cell)})
	typography := objectSchema(M{"scope": stringSchema, "size": intSchema, "lineHeight": intSchema, "weight": intSchema, "color": stringSchema, "lines": intSchema, "overflow": enum("", "省略", "裁切")})
	spacing := objectSchema(M{"scope": stringSchema, "paddingX": intSchema, "paddingY": intSchema, "columnGap": intSchema, "rowGap": intSchema, "itemGap": intSchema, "align": stringSchema, "dividers": enum("", "无", "可见")})
	icon := objectSchema(M{"scope": stringSchema, "width": intSchema, "height": intSchema, "align": stringSchema})
	design := objectSchema(M{"typography": arraySchema(typography), "spacing": arraySchema(spacing), "iconBoxes": arraySchema(icon)})
	return objectSchema(M{"appearance": stringSchema, "design": design, "modules": arraySchema(module), "flatPlan": flatSchema()})
}
func psdSchema() M {
	n := M{"type": "integer", "minimum": 0, "maximum": 1000}
	color := M{"type": "string", "pattern": guide("HEX_COLOR")}
	visible := M{"type": "string", "pattern": `\S`}
	paint := M{"color": color, "endColor": color, "angle": M{"type": "integer", "minimum": -360, "maximum": 360}}
	box := M{"name": visible, "z": n, "left": n, "top": n, "right": n, "bottom": n}
	base := objectSchema(merge(paint, M{"kind": enum("background", "transparent", "rect"), "name": visible, "detail": stringSchema}))
	contour := merge(arraySchema(objectSchema(M{"x": n, "y": n})), M{"minItems": 3, "maxItems": 128})
	layer := M{"anyOf": []M{
		objectSchema(merge(box, M{"kind": enum("text"), "text": visible, "color": color, "family": enum("sans", "serif"), "weight": enum("Light", "Regular", "Medium", "Bold", "Heavy")})),
		objectSchema(merge(box, M{"kind": enum("artText"), "text": visible, "detail": visible})),
		objectSchema(merge(merge(box, paint), M{"kind": enum("rect", "ellipse")})),
		objectSchema(merge(merge(box, paint), M{"kind": enum("icon"), "contours": merge(arraySchema(contour), M{"minItems": 1, "maxItems": 16})})),
	}}
	subject := objectSchema(merge(box, M{"kind": enum("asset"), "detail": visible}))
	return objectSchema(M{"subjects": merge(arraySchema(subject), M{"maxItems": 63}), "layers": merge(arraySchema(layer), M{"maxItems": 63}), "base": base})
}
func conforms(value any, schema M) bool {
	if variants, ok := schema["anyOf"].([]M); ok {
		for _, v := range variants {
			if conforms(value, v) {
				return true
			}
		}
		return false
	}
	switch schema["type"] {
	case "object":
		props := obj(schema["properties"])
		data := obj(value)
		if data == nil || len(props) != len(data) {
			return false
		}
		for k, v := range props {
			if !conforms(data[k], obj(v)) {
				return false
			}
		}
		return true
	case "array":
		a := arr(value)
		if a == nil || has(schema, "minItems") && len(a) < num(schema["minItems"]) || has(schema, "maxItems") && len(a) > num(schema["maxItems"]) {
			return false
		}
		for _, v := range a {
			if !conforms(v, obj(schema["items"])) {
				return false
			}
		}
		return true
	case "integer":
		f, ok := value.(float64)
		return ok && float64(num(f)) == f && (!has(schema, "minimum") || num(f) >= num(schema["minimum"])) && (!has(schema, "maximum") || num(f) <= num(schema["maximum"]))
	case "string":
		v, ok := value.(string)
		choices, _ := schema["enum"].([]string)
		return ok && (choices == nil || slices.Contains(choices, v))
	case "boolean":
		_, ok := value.(bool)
		return ok
	}
	return false
}
