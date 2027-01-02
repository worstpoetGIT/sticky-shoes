// Written by scripts/foods.py. For 100 g: kcal, protein, fat, carbohydrate without fibre, fibre. Fibre is empty when nobody measured it.
// From "McCance and Widdowson's The Composition of Foods Integrated Dataset 2021", Open Government Licence v3.0, and USDA FoodData Central.

/** Everyday food: also the grams of one, the grams of a portion, that in words, and what else it is called. With ~ it is worked out from its ingredients. */
export const DAILY = `Chicken breast, cooked|148|32|2.2|0|0|170|120|a palm|chicken, grilled chicken, chicken fillet, chicken breast
Chicken breast, raw|106|24|1.1|0|0|180|160|a small fillet|raw chicken
Chicken thigh, cooked|196|24.4|10.9|0|0|90|120|a palm|chicken thighs
Chicken drumstick|185|25.8|9.1|0|0|75|75|one drumstick|drumsticks, chicken leg
Chicken wings|226|24.8|14.1|0|0|35|105|three wings|chicken wing
Roast chicken|177|27.3|7.5|0|0||120|a palm|whole chicken, rotisserie chicken
Chicken curry|145|11.7|9.8|2.5|2.2||250|a bowl|chicken masala
Curry gravy, without meat~|104|0.7|9.1|5.1|1.5||150|a small bowl|gravy, curry gravy, chicken gravy, chicken curry gravy, mutton gravy, mutton curry gravy, lamb gravy, fish curry gravy, egg curry gravy, masala gravy, curry sauce, gravy of chicken curry, gravy of curry
Butter chicken|156|12.4|9.8|4.9|1.4||250|a bowl|chicken tikka masala, chicken makhani, tikka masala
Chicken korma|127|14.6|5.1|4.6|0.7||250|a bowl|korma
Tandoori chicken|214|27.4|10.8|2|0.8||150|a leg piece|chicken tikka, tandoori
Chicken biryani|163|8.5|7.4|16.6|1.2||350|a plate|biryani, biriyani
Lamb biryani|195|7.1|9.2|20.9|0.6||350|a plate|mutton biryani
Turkey breast, cooked|155|35|1.7|0|0||120|a palm|turkey
Beef mince, cooked|209|21.8|13.5|0|0||120|a palm|mince, minced beef, ground beef, beef
Beef steak, cooked|213|24.8|12.6|0|0|170|170|a steak|steak, sirloin, rump steak
Lamb, cooked|240|28.1|14.2|0|0||120|a palm|roast lamb, mutton
Lamb chop|221|28.3|12|0|0|80|160|two chops|lamb chops, mutton chops
Lamb curry|149|14.4|9.1|3.9|1.8||250|a bowl|mutton curry, rogan josh
Pork chop, cooked|237|33.3|11.5|0|0|140|140|a chop|pork, pork loin
Bacon, grilled|287|23.2|21.6|0|0|25|50|two rashers|rasher, rashers, bacon
Sausage, pork|294|14.5|22.1|9.8|2.3|40|80|two sausages|sausages
Ham|107|18.4|3.3|1|0.1|25|25|a slice|cooked ham
Salmon, cooked|232|25.2|14.6|0|0|130|130|a fillet|salmon fillet, grilled salmon, baked salmon
Smoked salmon|184|22.8|10.1|0.5|0||50|two slices|
White fish, cooked|100|23.9|0.5|0|0|140|140|a fillet|cod, haddock, fish, hake
Fish in batter|240|16.8|14.7|10.7|0.5|170|170|one fillet|battered fish, fried fish, battered cod
Fish curry|139|11.3|9.6|1.9|2.1||250|a bowl|
Tuna, tinned|109|24.9|1|0|0|110|110|a tin, drained|tuna, canned tuna, tuna in brine, tuna in water
Prawns, cooked|102|23.5|0.9|0|0|10|100|a handful|shrimp, prawn
Mackerel, cooked|283|20.3|22.4|0|0|110|110|a fillet|mackerel
Egg, boiled|143|14.1|9.6|0|0|50|50|one egg|egg, eggs, hard boiled egg, whole egg, anda
Egg, fried|196|13.6|14.8|0.8|0|50|50|one egg|fried eggs
Egg, scrambled|152|14.6|10.4|0|0|60|120|two eggs|scrambled eggs
Egg, poached|149|13.3|10.6|0|0|50|50|one egg|poached eggs
Egg white|52|13|0|0|0|33|99|of three eggs|egg whites
Omelette|191|10.9|16.4|0|0|120|120|of two eggs|omelet, plain omelette
Egg omelette|191|10.9|16.4|0|0|60|120|of two eggs|egg omelet, eggs omelette
Egg curry|135|5.4|10.6|4.7|1.4||250|a bowl|
Tofu|144|17.3|8.7|0.5|2.3||120|a palm|firm tofu
Paneer|328|26|24.5|0.9|0||60|two thumbs|panir, paneer tikka, paneer cubes
Palak paneer~|162|10.2|12.3|2.5|1.6||250|a bowl|saag paneer, spinach paneer
Paneer butter masala~|211|10.6|17.2|3.6|0.9||250|a bowl|paneer makhani, shahi paneer, paneer curry, paneer tikka masala
Soya chunks, dry|327|51.5|1.2|16.4|17.5||30|a handful|meal maker, soya chunks, soy chunks, nutrela
Quorn|73|14|1.4|1.1|8.3||100|a handful|quorn pieces
Rice, cooked|117|2.8|0.7|26.5|0.6||180|a fist|rice, white rice, basmati rice, basmati, boiled rice, steamed rice, chawal
Rice, dry|351|8.1|0.5|83.7|1.1||70|one person|uncooked rice, raw rice
Brown rice, cooked|132|3.6|0.9|29.2|1.5||180|a fist|brown rice
Fried rice|186|4.3|4.9|33.3|1.1||300|a plate|egg fried rice, chicken fried rice, veg fried rice
Pilau rice|134|2.5|3.7|24.3|0.6||200|a bowl|pulao, pulav, jeera rice, pilaf, veg pulao
Curd rice~|117|4|3.7|18.1|0.3||250|a bowl|yogurt rice, dahi rice, perugu annam
Lemon rice~|178|3.8|7.9|24.5|0.9||200|a bowl|pulihora, tamarind rice
Pasta, cooked|169|5.5|0.8|37.2|2.5||200|a bowl|pasta, spaghetti, penne, macaroni, fusilli
Pasta, dry|371|13|1.5|71.5|3.2||80|one person|uncooked pasta, raw pasta
Spaghetti bolognese|126|6.6|2.8|20|1.2||400|a plate|spag bol, bolognese
Noodles, cooked|166|5.8|1|35.7|3||200|a bowl|noodles, egg noodles, ramen
Fried noodles|244|5|12.2|30.5|2||300|a plate|chow mein, hakka noodles, stir fried noodles
Potato, boiled|86|1.7|0.1|18.2|1.8|170|170|one potato|potato, potatoes, boiled potatoes, aloo, spud, spuds
Potato, baked|97|2.5|0.2|22.6|2.6|180|180|one potato|jacket potato, baked potatoes
Mashed potato|102|1.9|3.9|15.9|1.4||180|two scoops|mash, mashed potatoes
Roast potatoes|161|2.6|5.7|26.4|2.7|50|150|three pieces|roast potato, roasted potatoes
Sweet potato, boiled|58|1.7|0.2|13|2.7|150|150|one potato|sweet potato, sweet potatoes, shakarkandi, steamed sweet potato
Sweet potato, baked|115|1.6|0.4|27.9|5.2|150|150|one potato|roasted sweet potato, roast sweet potato, air fried sweet potato
Chips|290|3.5|14.2|39.7|3.8||150|a portion|french fries, fries
Crisps|532|6.4|34|50.7|3.1||25|a small bag|potato crisps, lays, tayto
Oats, dry|381|10.9|8.1|70.7|7.8||40|half a cup|oats, oatmeal, porridge oats, rolled oats, overnight oats
Porridge, with milk|112|4.9|4.7|13.3|0.9||250|a bowl|porridge, porridge made with milk
Porridge, with water|47|1.4|1|8.8|1||250|a bowl|
Muesli|366|9.2|6.3|72.6|8.8||50|a small bowl|
Granola|489|13.7|24.3|45|8.9||50|a small bowl|
Cornflakes|376|7.1|0.8|90.9|2.6||30|a small bowl|corn flakes, cereal
Weetabix|332|10.5|1.9|72.7|9.7|19|38|two of them|wheat biscuits
Bread, white|219|7.9|1.6|46.1|2.5|36|36|a slice|bread, white bread, sliced pan
Bread, wholemeal|217|9.4|2.5|42|7|38|38|a slice|brown bread, wholemeal bread, whole wheat bread, multigrain bread
Toast|267|9.7|2|56.2|3|30|30|a slice|white toast, toasted bread
Soda bread|261|7.6|1.6|57.3|2.7|50|50|a slice|irish soda bread
Baguette|263|9|1.9|56.1|3.3||60|a hand long|french stick, roll, bread roll
Pitta|255|9.1|1.3|55.1|2.3|60|60|one pitta|pita, pita bread, pitta bread
Tortilla wrap|285|7.8|5.7|53.9|3.6|62|62|one wrap|wrap, tortilla
Bagel|273|10|1.8|57.8|3|90|90|one bagel|
Croissant|373|8.3|19.7|43.3|3.1|60|60|one croissant|
Chapati|202|7.3|1|43.7|4.8|45|45|one chapati|roti, phulka, chapathi, chapatti, rotis
Chapati, with ghee|328|8.1|12.8|48.3|5.2|50|50|one chapati|roti with ghee, butter roti
Paratha|333|7.8|14.4|45.8|4.9|90|90|one paratha|parotta, porotta, aloo paratha
Naan|285|7.8|7.3|50.2|2.9|130|130|one naan|nan, butter naan, garlic naan, kulcha
Puri|366|7.2|22.3|36.5|3.5|25|75|three puris|poori, puris, pooris
Dosa~|219|5.4|7.2|35.1||90|90|one dosa|plain dosa, dosas
Masala dosa~|180|3.7|7|27.2||180|180|one dosa|
Idli~|139|4.8|0.4|30.5||45|135|three idlis|idly, idlis, idlies
Vada~|262|12.3|14.6|20.2||45|90|two vadas|medu vada, wada, vadas, garelu
Upma~|147|3.1|6.2|21|1.4||200|a bowl|uppittu, rava upma
Poha~|196|3.6|6.9|32.1|1.4||200|a bowl|flattened rice, aval
Khichdi~|109|3.5|3.4|17|1.9||250|a bowl|pongal, kichdi, khichri
Dal|116|4.6|5.5|13.5|2.1||200|a bowl|daal, dhal, dahl, dal tadka, dal fry, pappu, lentil curry, toor dal, moong dal
Masoor dal|141|7.2|4.6|19.3|2||200|a bowl|red lentil curry
Dal makhani|154|8.4|6.7|15.3|||200|a bowl|dal makhni
Sambar|49|3.1|0.9|7.7|2.4||200|a bowl|sambhar
Rajma|106|4.7|5.6|10.1|3.8||200|a bowl|kidney bean curry, rajma masala
Chole|109|5.9|3.5|14.3|3.3||200|a bowl|chana masala, chickpea curry, chole masala, chana
Aloo gobi|60|2.6|2|6.7|2.1||200|a bowl|potato and cauliflower curry, gobi
Aloo curry|94|1.8|4|13.8|2||200|a bowl|potato curry, aloo sabzi, bombay potato
Vegetable curry|64|2.3|2.6|9.2|2.2||200|a bowl|veg curry, mixed veg curry, sabzi, sabji, kurma
Bhindi masala|71|2.9|4.6|4.9|7.2||150|a small bowl|okra curry, bhindi, okra fry
Raita|57|4.4|2.4|5.8|0.4||100|a small bowl|
Samosa|217|5.1|9.3|30|3.5|60|60|one samosa|samosas, vegetable samosa
Pakora|270|11.2|14.7|24.6|5.7|25|75|three of them|pakoras, bhaji, bhajji, onion bhaji, pakoda
Gulab jamun|306|7.2|12.8|43.3|0.2|40|80|two of them|gulab jamuns, jamun
Lentils, cooked|92|7.8|0.7|14.5|7.4||150|a fist|lentils, boiled lentils
Chickpeas, cooked|129|8.4|3|18.3|10.6||120|half a tin|chickpeas, chick peas, garbanzo, boiled chana, boiled chickpeas
Kidney beans, cooked|100|8.6|1|15.1|11.1||120|half a tin|kidney beans, boiled rajma, beans
Baked beans|81|5|0.5|15|4.9||200|half a tin|beans in tomato sauce
Milk, whole|63|3.4|3.6|4.6|0||250|a glass|milk, full fat milk, whole milk
Milk, low fat|46|3.5|1.7|4.7|0||250|a glass|semi skimmed milk, light milk, low fat milk, toned milk
Milk, skimmed|34|3.5|0.3|4.8|0||250|a glass|skim milk, skimmed milk
Oat milk|48|0.8|2.8|5.1|0||250|a glass|
Soya milk|38|3.5|2.1|1.3|0||250|a glass|soy milk
Almond milk|15|0.6|1.2|0.3|0||250|a glass|
Yogurt|79|5.7|3|7.8|0||150|a small bowl|curd, dahi, plain yogurt, natural yogurt, yoghurt, perugu
Greek yogurt|133|5.7|10.2|4.8|0||150|a small bowl|greek yoghurt, greek style yogurt
Greek yogurt, 0%|61|10.3|0.4|3.6|0||200|a bowl|fat free greek yogurt, 0% yogurt, zero fat greek yogurt, low fat greek yogurt
Skyr|61|10.3|0.4|3.6|0||200|a bowl|high protein yogurt, protein yogurt
Buttermilk|40|3.3|1.1|4.8|0||250|a glass|chaas, majjiga, chaach
Lassi|65|2.6|0.9|12.3|0||250|a glass|sweet lassi, mango lassi
Cottage cheese|103|9.4|6|3.1|0||150|half a tub|
Cheddar|416|25.4|34.9|0.1|0|25|25|a slice|cheese, cheese slice, grated cheese, cheddar cheese
Mozzarella|257|18.6|20.3|0|0|125|60|half a ball|mozzarella cheese
Feta|250|15.6|20.2|1.5|0||40|a small piece|feta cheese
Halloumi|313|23.9|23.5|1.7|0|30|60|two slices|halloumi cheese
Parmesan|415|36.2|29.7|0.9|0||10|a tablespoon, grated|parmesan cheese
Cream cheese|252|5.3|24.4|3|0||20|a tablespoon|philadelphia, soft cheese
Butter|744|0.6|82.2|0.6|0||10|a thumb tip|salted butter
Ghee|878|0.1|97.6|0|0||10|two teaspoons|clarified butter, neyyi
Oil|899|0|99.9|0|0||14|a tablespoon|olive oil, cooking oil, sunflower oil, vegetable oil, coconut oil
Cream|193|3.3|19.1|2.2|0||30|two tablespoons|single cream, fresh cream
Peanut butter|607|22.8|51.8|13.1|6.6||20|a tablespoon|pb
Almonds|554|21.2|49.9|5.3|12.5|1.2|25|a small handful|almond, badam
Cashews|573|17.7|48.2|18.1|3.2|1.6|25|a small handful|cashew, kaju, cashew nuts
Walnuts|688|14.7|68.5|3.3|3.5|4|25|a small handful|walnut, akhrot
Peanuts|564|25.8|46|12.5|6.2|0.8|25|a small handful|peanut, groundnuts, roasted peanuts
Pistachios|601|17.9|55.4|8.2|7.4|0.7|25|a small handful|pistachio, pista
Mixed nuts|581|23.8|49.1|11.6|6.2||25|a small handful|nuts, dry fruits, trail mix
Chia seeds|486|16.5|30.7|7.7|34.4||12|a tablespoon|chia
Banana|89|1.1|0.3|20.2|2.6|100|100|one banana|bananas, banana peeled
Apple|51|0.6|0.5|11.6|1.2|150|150|one apple|apples
Orange|36|0.8|0.2|8.2|1.2|140|140|one orange|oranges
Mandarin|53|0.8|0.3|11.5|1.8|70|70|one of them|tangerine, clementine, satsuma, easy peeler, mandarins
Pear|43|0.3|0.1|10.9|2.7|150|150|one pear|pears
Peach|33|1|0.1|7.6|1.5|130|130|one peach|peaches, nectarine
Kiwi|44|0.8|0.9|8.6|2.7|70|70|one kiwi|kiwis, kiwi fruit
Grapes|65|0.7|0.2|16.1|1.3|5|100|a handful|grape
Strawberries|30|0.6|0.5|6.1|3.8|15|100|a handful|strawberry
Blueberries|40|0.9|0.2|9.1|1.5|1.5|80|a handful|blueberry, berries, mixed berries
Raspberries|25|0.8|0.3|5.1|3.7|4|80|a handful|raspberry
Mango|60|0.8|0.4|13.4|1.6|200|200|one mango|mangoes, mangos
Pineapple|45|0.5|0.1|11.4|1.2||80|a slice|
Watermelon|31|0.5|0.3|7.1|0.1||280|a slice|melon
Avocado|171|1.8|17.4|1.8|3.1|145|75|half of one|avocados, guacamole
Dates|235|2.4|0.6|58.7|7.5|8|24|three dates|date, khajoor
Raisins|256|3|1|62.6|2.7||25|a small handful|kishmish, sultanas
Broccoli, cooked|34|4.1|0.5|3.5|3.8||100|a fist|broccoli, steamed broccoli
Carrot|34|0.5|0.4|7.7|3.9|80|80|one carrot|carrots, carrot raw
Tomato|14|0.5|0.1|3|1|100|100|one tomato|tomatoes
Cherry tomatoes|22|1.1|0.5|3.6|1.3|15|75|five of them|cherry tomato
Cucumber|14|1|0.6|1.2|0.7|300|100|a third of one|cucumbers
Onion|35|1|0.1|8|2.2|110|50|half of one|onions, raw onion
Pepper|26|1|0.3|3.9|2.1|160|80|half of one|capsicum, bell pepper, red pepper, peppers
Spinach, cooked|19|2.2|0.8|0.8|2.1||90|a fist|spinach, palak
Mushrooms|7|1|0.2|0.3|0.7|15|80|five of them|mushroom
Peas|79|6.7|1.6|10|5.6||80|three tablespoons|green peas, garden peas, matar
Sweetcorn|67|3.6|1.9|9.5|5.1|150|80|three tablespoons|corn, corn on the cob
Mixed vegetables, cooked|65|2.9|0.1|8.7|4.4||120|a fist|vegetables, veggies, veg, mixed veg, boiled vegetables
Salad, no dressing|13|1|0.4|1.6|1.1||80|a bowl|salad, green salad, mixed salad
Hummus|307|6.8|26.7|10.5|4.9||50|two tablespoons|houmous
Whey protein|352|78.1|1.6|3.1|3.1|30|30|a scoop|whey, protein powder, protein shake, whey isolate, protein scoop
Protein bar|360|33|11|33||60|60|one bar|protein bars
Pizza|272|12.2|9.8|36.1|2.9|350|110|a slice|margherita, cheese pizza, pizza slice
Pepperoni pizza|255|13.2|10.3|29.1|2|350|110|a slice|meat pizza, chicken pizza
Burger|283|21.9|17.4|10.3|0.4|220|220|one burger|hamburger, beef burger
Cheeseburger|254|13.6|10.4|28.3|1.4|120|120|one, from a takeaway|cheese burger
Chicken burger|235|12.5|10.8|23.4|1.3|180|180|one burger|chicken fillet burger
Chicken nuggets|302|15.8|19.8|15.1||17|100|six of them|nuggets, chicken nugget
Soup, vegetable|55|1|4.2|3.7|0.9||300|a bowl|soup, vegetable soup
Soup, tomato|51|0.9|2|7.8|0.6||300|a bowl|tomato soup
Chocolate|519|7.3|31.1|56|2.3||25|a row|milk chocolate, dairy milk
Dark chocolate|598|7.8|42.6|35|10.9||25|a row|
Biscuit|463|6.2|21.3|65.6|3.8|15|15|one biscuit|biscuits, digestive, cookie, cookies
Ice cream|169|3.2|8.2|22|0.2|60|60|a scoop|vanilla ice cream
Doughnut|413|5.8|25.7|42.3|2.7|70|70|one doughnut|donut, donuts, doughnuts
Muffin|375|5|19.5|47.8|1.8|85|85|one muffin|muffins
Scone|346|7.2|12.3|55.2|2.2|70|70|one scone|scones
Honey|288|0.4|0|76.4|0||20|a tablespoon|
Jam|261|0.6|0|69|1.1||15|a tablespoon|
Sugar|394|0|0|100|0||4|a teaspoon|white sugar
Ketchup|115|1.6|0.1|28.6|0.9||15|a tablespoon|tomato ketchup, tomato sauce
Mayonnaise|686|1.1|74.8|2.4|0||15|a tablespoon|mayo
Coconut chutney~|234|4.8|20|9.1|||40|two tablespoons|chutney
Orange juice|33|0.6|0|8.1|0.1||250|a glass|juice, fruit juice, apple juice
Cola|41|0|0|10.9|0|330|330|a can|coke, pepsi, fizzy drink
Diet cola|1|0|0|0|0|330|330|a can|coke zero, diet coke, pepsi max
Beer|43|0.5|0|3.5|0||568|a pint|lager, guinness, stout
Wine|85|0.1|0|2.6|0||175|a glass|red wine, white wine
Coffee, black|2|0.2|0|0.3|0||200|a cup|black coffee, espresso, americano, coffee
Latte|47|2.5|2.7|3.4|0||300|a cup|cappuccino, flat white, milk coffee, filter coffee, coffee with milk
Tea, with milk|8|0.4|0.4|0.5|0||200|a cup|tea, chai, milk tea, irish breakfast tea
Green tea|0|0.1|0|0|0||200|a cup|black tea, herbal tea
Masala chai~|59|2|2.2|8.1|0||150|a cup|indian tea, chai with sugar
Stir-fried vegetables|101|2.9|4.2|8.7|4.4||200|a bowl|stir fry, stir fried veg
Cheese sandwich|282|12|14.4|27.7|1.5|150|150|one sandwich|cheese and pickle sandwich, cheese toastie
Ham sandwich|163|8.2|4.1|25|1.6|160|160|one sandwich|ham salad sandwich, ham and cheese sandwich
Chicken sandwich|172|10.7|4.9|22.5|1.4|170|170|one sandwich|chicken salad sandwich
Tuna sandwich|237|12.5|10.2|25.3|1.4|150|150|one sandwich|tuna mayo sandwich
Egg sandwich|243|8.8|11.2|28.5|1.5|150|150|one sandwich|egg mayo sandwich
Doner kebab|248|14.1|16|12.5|0.9|300|300|one, in bread|kebab, shawarma
Pancake|254|6.3|9.7|37.8|1|60|120|two pancakes|pancakes, crepe
Paneer bhurji~|244|15.9|18.7|3.1|0.8||150|a small bowl|scrambled paneer
Egg bhurji~|146|8.7|11.4|2.5|0.7||150|of two eggs|masala scrambled eggs, anda bhurji`;

/** Everything else */
export const TABLE = `Ackee, canned, drained|151|2.9|15.2|0.8|
Agar, dried|16|1.3|1.2|0|81.1
Agar, dried, soaked and drained|2|0.2|0.1|0|15
Alfalfa sprouts, raw|24|4|0.7|0.4|1.7
Almonds, flaked and ground|612|21.1|55.8|6.9|7.4
Almonds, toasted|579|21|52.5|5.9|10.9
Almonds, whole kernels|554|21.2|49.9|5.3|12.5
Amaranth leaves, boiled|16|3|0.3|0.3|
Amaranth leaves, raw|18|3.5|0.3|0.3|
Amla|58|0.5|0.1|13.7|
Anchovies, canned in oil, drained|191|25.2|10|0|0
Apple juice concentrate, unsweetened, commerical|223|0.5|0.6|57.6|0
Apple juice, clear, ambient and chilled|37|0.1|0|9.7|0
Apple sauce|79|0.3|0.2|20.2|1.4
Apples, cooking, baked with sugar|69|0.2|0.4|17.1|1.9
Apples, cooking, baked without sugar|47|0.2|0.4|11.4|2
Apples, cooking, raw, peeled|37|0.3|0.3|8.9|1.7
Apples, cooking, stewed with sugar|81|0.2|0.3|20.8|1.4
Apples, cooking, stewed without sugar|40|0.2|0.3|9.7|1.7
Apples, eating, dried|238|2|0.5|60.1|9.7
Apples, eating, raw, flesh and skin|51|0.6|0.5|11.6|1.2
Apricots, dried|188|4.8|0.7|43.4|7.7
Apricots, dried, stewed with sugar|92|1.9|0.3|22|3
Apricots, dried, stewed without sugar|77|2|0.3|17.8|3.2
Apricots, raw, flesh and skin|31|0.9|0.1|7.2|1.7
Apricots, ready-to-eat, semi-dried|161|2.2|0.5|39.4|5.3
Apricots, stewed with sugar|72|0.7|0.1|18.3|1.6
Apricots, stewed without sugar|27|0.7|0.1|6.2|1.5
Arrowhead, boiled|91|4.2|0.3|17.8|
Arrowhead, raw|107|5|0.3|21.5|
Arrowroot|355|0.4|0.1|94|0.1
Artichoke, Jerusalem, boiled|41|1.6|0.1|10.6|3.5
Artichoke, globe, base of leaves and heart, boiled|18|2.9|0.2|2.7|
Artichoke, globe, raw|18|2.8|0.2|2.7|
Asparagus, grilled|25|3.5|0.4|2|1.6
Asparagus, raw|25|2.9|0.6|2|1.7
Asparagus, roasted in rapeseed oil|35|3.5|1.5|2|1.6
Asparagus, steamed|21|2.9|0.4|1.6|1.3
Aubergine, flesh and skin, boiled|14|0.7|0.5|1.8|1.8
Aubergine, flesh and skin, roasted in rapeseed oil|62|2.1|3.8|5.2|5.1
Aubergine, fried in butter|302|1.2|31.9|2.8|2.3
Aubergine, fried in corn oil|302|1.2|31.9|2.8|2.3
Aubergine, fried in rapeseed oil|302|1.2|31.9|2.8|2.3
Aubergine, raw|15|0.9|0.4|2.2|2
Aubergine, stuffed with lentils and vegetables|64|2|4.6|3.9|1.9
Aubergine, stuffed with rice|86|1.9|2.1|15.9|2.1
Aubergine, stuffed with vegetables, cheese topping|119|5|9.7|3.6|2.2
Avocado, Fuerte|189|2.1|19.3|1.9|3.4
Avocado, Hass|171|1.8|17.4|1.8|3.1
Ayr, raw|75|15.9|1.3|0|0
Babaco|17|1.1|0.1|3.1|
Bacha, raw|123|18.1|5.6|0|0
Bacon loin steaks, lean, grilled|158|28.9|4.3|1.1|0
Bacon rashers, back, 'tendersweet', grilled|213|26.4|11.9|0|0
Bacon rashers, back, dry-cured, grilled|257|28.4|15.9|0|0
Bacon rashers, back, dry-fried|295|24.2|22|0|0
Bacon rashers, back, fat trimmed, grilled|214|25.7|12.3|0|0
Bacon rashers, back, fat trimmed, raw|136|18.8|6.7|0|0
Bacon rashers, back, grilled|287|23.2|21.6|0|0
Bacon rashers, back, grilled crispy|313|36|18.8|0|0
Bacon rashers, back, microwaved|307|24.2|23.3|0|0
Bacon rashers, back, raw|215|16.5|16.5|0|0
Bacon rashers, back, reduced salt, grilled|282|24.1|20.6|0|0
Bacon rashers, back, smoked, grilled|293|23.4|22.1|0|0
Bacon rashers, back, sweetcure, grilled|258|23.8|17.4|1.6|0
Bacon rashers, middle, fried in corn oil|350|23.4|28.5|0|0
Bacon rashers, middle, grilled|307|24.8|23.1|0|0
Bacon rashers, middle, raw|241|15.2|20|0|0
Bacon rashers, streaky, fried in corn oil|335|23.8|26.6|0|0
Bacon rashers, streaky, grilled|337|23.8|26.9|0|0
Bacon rashers, streaky, raw|276|15.8|23.6|0|0
Bagels, plain|273|10|1.8|57.8|3
Baked beans, canned in barbecue sauce|77|5.3|0.4|14|4.9
Baked beans, canned in tomato sauce|81|5|0.5|15|4.9
Baked beans, canned in tomato sauce, reduced sugar, reduced salt|75|5|0.5|13.5|4.9
Baked beans, canned in tomato sauce, with pork sausages|98|6|4.5|11|3.3
Baking fat and margarine (75-90% fat), hard block|688|0|76.4|0|0
Baking powder|163|5.2|0|37.8|0
Banana bread|331|4.4|12.4|53.9|1.4
Banana split|205|2.3|11.8|23.9|0.6
Bananas|81|1.2|0.1|20.3|1.4
Bannocks, made with beremeal|266|9.3|1.7|56.8|1
Bannocks, made with wheat flour|292|8.5|1.3|65.5|3.1
Barbecue sauce|140|1|0.1|36.1|1.2
Barcelona nuts, Kernel only|639|10.9|64|5.2|
Barley water, diluted|18|0.1|0|4.7|0
Barley water, undiluted|90|0.3|0|23.7|0
Barley, pearl, boiled|120|2.7|0.6|27.6|
Barley, pearl, raw|360|7.9|1.7|83.6|
Basil, dried, ground|251|14.4|4|43.2|
Basil, fresh|40|3.1|0.8|5.1|
Bass, sea, baked|154|23.2|6.8|0|0
Bass, sea, raw|168|20|9.8|0|0
Bay leaf, dried|313|7.6|8.4|48.6|
Bean loaf, mixed beans|148|6.6|7.2|15.1|4.3
Beanburger, aduki, fried in rapeseed oil|190|8.1|7.3|24.1|4.4
Beanburger, butter bean, fried in rapeseed oil|194|5.7|10.6|20.2|4
Beanburger, red kidney bean, fried in rapeseed oil|202|6.2|10.7|21.7|4.8
Beanburger, soya, fried in rapeseed oil|193|10.5|10.7|14.5|4.6
Beans, aduki, whole, dried, boiled|123|9.3|0.2|22.5|5.5
Beans, balor, ends trimmed, raw|23|2.7|0.1|3|3.5
Beans, blackeye, whole, dried, boiled|116|8.8|0.7|19.9|3.5
Beans, broad, whole, boiled|91|9|1|12.3|9
Beans, broad, whole, raw|59|5.7|1|7.2|6.1
Beans, butter, canned, re-heated, drained|77|5.9|0.5|13|4.6
Beans, butter, dried, boiled|105|8.1|1.1|16.8|11.2
Beans, cannellini, canned, re-heated, drained|104|7.6|1.6|15.9|6.8
Beans, chick peas, Kabuli, split, dried, boiled|114|7.7|2|17.4|
Beans, chick peas, Kabuli, whole, dried, boiled|129|8.4|3|18.3|10.6
Beans, chick peas, canned, re-heated, drained|129|8.4|3|18.3|7.1
Beans, cluster, raw|23|2.6|0.1|3|
Beans, edamame, frozen, boiled|142|12.2|7.6|6.5|5.9
Beans, green, boiled|26|2.1|0.3|4|4.1
Beans, green, raw|24|2.1|0.4|3.1|3.4
Beans, haricot, canned, re-heated, drained|96|7.1|1|15.6|6.8
Beans, haricot, whole, dried, boiled|95|6.6|0.5|17.2|6.1
Beans, mung, dahl, dried, boiled|92|7.8|0.4|15.3|
Beans, mung, whole, dried, boiled|100|8.6|0.7|15.8|6.1
Beans, papri, raw|40|5.4|0.3|4.2|
Beans, pigeon peas, dahl, dried, boiled|118|8.7|0.5|21.2|
Beans, pigeon peas, whole, dried, boiled|117|8.5|0.5|21.2|
Beans, pinto, dried, boiled|137|8.9|0.7|23.9|
Beans, pinto, re-fried beans|107|6.2|1.1|15.3|
Beans, red kidney, canned in water, re-heated, drained|100|8.6|1|15.1|6.8
Beans, red kidney, dried, boiled|100|8.6|1|15.1|11.1
Beans, runner, boiled|16|1.1|0.5|1.9|2.2
Beans, runner, raw|22|1.6|0.4|3.2|2
Beans, soya, dried, boiled|141|14|7.3|5.1|6.1
Beans, sword, raw|41|2.5|0.3|7.2|
Beansprouts, mung, boiled|25|2.5|0.5|2.8|1.3
Beansprouts, mung, raw|31|2.9|0.5|4|1.5
Beansprouts, mung, stir-fried in rapeseed oil|72|1.9|6.1|2.5|0.9
Beef Stroganoff|171|15.3|11.2|2.5|0.6
Beef Wellington|356|16.3|25.5|16.2|1.4
Beef bourguignon|140|13.8|6.2|2.5|0.4
Beef bourguignonne, made with lean beef|105|14.1|4.2|2.5|0.5
Beef extract|179|40.4|0.6|3.2|0
Beef olives|159|13.9|11|1.6|0.2
Beef steak pudding|207|11.5|10.2|18.7|1.1
Beef, braising steak, braised, lean and fat|246|32.9|12.7|0|0
Beef, braising steak, braised, lean only|225|34.4|9.7|0|0
Beef, braising steak, raw, lean|139|21.8|5.7|0|0
Beef, braising steak, raw, lean and fat|160|20.7|8.6|0|0
Beef, braising steak, slow cooked, lean|197|31.4|7.9|0|0
Beef, braising steak, slow cooked, lean and fat|217|29|11.2|0|0
Beef, brisket, boiled, lean|225|31.4|11|0|0
Beef, brisket, boiled, lean and fat|268|27.8|17.4|0|0
Beef, brisket, raw, lean|139|21.1|6.1|0|0
Beef, brisket, raw, lean and fat|218|18.4|16|0|0
Beef, fat, cooked|533|15.5|52.3|0|0
Beef, fat, raw|558|18.9|53.6|0|0
Beef, fat, raw, extra trimmed|677|6.8|72.2|0|0
Beef, fillet steak, fried in corn oil, lean|184|28.2|7.9|0|0
Beef, fillet steak, fried in corn oil, lean and fat|192|28|8.9|0|0
Beef, fillet steak, from steakhouse, lean|178|28.7|7|0|0
Beef, fillet steak, from steakhouse, lean and fat|184|28.5|7.8|0|0
Beef, fillet steak, grilled, lean|188|29.1|8|0|0
Beef, fillet steak, grilled, lean and fat|200|28.7|9.5|0|0
Beef, fillet steak, raw, lean|140|21.2|6.1|0|0
Beef, fillet steak, raw, lean and fat|155|20.9|7.9|0|0
Beef, flank, pot-roasted, lean|253|31.8|14|0|0
Beef, flank, pot-roasted, lean and fat|309|27.1|22.3|0|0
Beef, flank, raw, lean|175|22.7|9.3|0|0
Beef, flank, raw, lean and fat|266|19.7|20.8|0|0
Beef, fore-rib/rib-roast, microwaved, lean|243|35|11.4|0|0
Beef, fore-rib/rib-roast, microwaved, lean and fat|306|30.4|20.5|0|0
Beef, fore-rib/rib-roast, raw, lean|145|21.5|6.5|0|0
Beef, fore-rib/rib-roast, raw, lean and fat|253|18.8|19.8|0|0
Beef, fore-rib/rib-roast, roasted, lean|236|33.3|11.4|0|0
Beef, fore-rib/rib-roast, roasted, lean and fat|300|29.1|20.4|0|0
Beef, lean, raw|129|22.5|4.3|0|0
Beef, lean, raw, extra trimmed|132|21.6|5.1|0|0
Beef, mince patties, barbecued|264|29.6|16.2|0|0
Beef, mince, extra lean, stewed|137|24.7|4.2|0|0
Beef, mince, frozen, stewed|204|19.3|14.1|0|0
Beef, mince, microwaved|263|26.4|17.5|0|0
Beef, mince, raw|225|19.7|16.2|0|0
Beef, mince, raw, extra lean|130|21.9|4.2|0|0
Beef, mince, stewed|139|10.9|9.9|2.5|0.3
Beef, mince, with vegetables, stewed|122|9.2|7.2|5.7|1.2
Beef, minced, stewed with onions, extra lean|113|12.1|3.6|2.5|0.3
Beef, rump steak, barbecued, lean|176|31.2|5.7|0|0
Beef, rump steak, barbecued, lean and fat|203|29.5|9.4|0|0
Beef, rump steak, fried in corn oil, lean and fat|228|28.4|12.7|0|0
Beef, rump steak, fried in corn oil, lean only|183|30.9|6.6|0|0
Beef, rump steak, from steakhouse, lean and fat|213|27.5|11.4|0|0
Beef, rump steak, from steakhouse, lean only|162|29.8|4.7|0|0
Beef, rump steak, grilled, lean only|177|31|5.9|0|0
Beef, rump steak, raw, lean|125|22|4.1|0|0
Beef, rump steak, raw, lean and fat|174|20.7|10.1|0|0
Beef, rump steak, strips, stir-fried in corn oil, lean|208|32.3|8.8|0|0
Beef, rump steak, strips, stir-fried in corn oil, lean and fat|248|29.7|14.4|0|0
Beef, silverside, pot-roasted, lean|193|34|6.3|0|0
Beef, silverside, pot-roasted, lean and fat|247|31|13.7|0|0
Beef, silverside, raw, lean|134|23.8|4.3|0|0
Beef, silverside, raw, lean and fat|215|20.4|14.8|0|0
Beef, silverside, salted, boiled, lean|184|30.4|6.9|0|0
Beef, silverside, salted, boiled, lean and fat|224|27.9|12.5|0|0
Beef, silverside, salted, raw, lean|140|19.2|7|0|0
Beef, silverside, salted, raw, lean and fat|227|16.3|18|0|0
Beef, sirloin joint, roasted, lean|188|32.4|6.5|0|0
Beef, sirloin joint, roasted, lean and fat|233|29.8|12.6|0|0
Beef, sirloin steak, fried in corn oil, lean|189|28.8|8.2|0|0
Beef, sirloin steak, fried in corn oil, lean and fat|233|26.8|14|0|0
Beef, sirloin steak, from steakhouse, lean|172|31.5|5.1|0|0
Beef, sirloin steak, from steakhouse, lean and fat|215|29.6|10.7|0|0
Beef, sirloin steak, grilled medium-rare, lean|176|26.6|7.7|0|0
Beef, sirloin steak, grilled medium-rare, lean and fat|213|24.8|12.6|0|0
Beef, sirloin steak, grilled rare, lean|166|26.4|6.7|0|0
Beef, sirloin steak, grilled rare, lean and fat|216|25.1|12.8|0|0
Beef, sirloin steak, grilled well-done, lean|225|33.9|9.9|0|0
Beef, sirloin steak, grilled well-done, lean and fat|257|31.8|14.4|0|0
Beef, sirloin steak, raw, lean|135|23.5|4.5|0|0
Beef, sirloin steak, raw, lean and fat|201|21.6|12.7|0|0
Beef, stewing steak, frozen, stewed, lean|195|29.7|8.5|0|0
Beef, stewing steak, frozen, stewed, lean and fat|212|26.9|11.6|0|0
Beef, stewing steak, pressure cooked, lean|199|35.1|6.5|0|0
Beef, stewing steak, pressure cooked, lean and fat|217|34|9|0|0
Beef, stewing steak, raw, lean|122|22.6|3.5|0|0
Beef, stewing steak, raw, lean and fat|146|22.1|6.4|0|0
Beef, stewing steak, stewed, lean|185|32|6.3|0|0
Beef, stewing steak, stewed, lean and fat|203|29.2|9.6|0|0
Beef, stir-fried with green peppers|145|11.8|8|6.1|0.8
Beef, topside, microwaved, lean|181|35|4.6|0|0
Beef, topside, microwaved, lean and fat|228|32.1|11.1|0|0
Beef, topside, raw, lean|116|23|2.7|0|0
Beef, topside, raw, lean and fat|198|20.4|12.9|0|0
Beef, topside, roasted medium-rare, lean|175|32.2|5.1|0|0
Beef, topside, roasted medium-rare, lean and fat|222|29.9|11.4|0|0
Beef, topside, roasted well-done, lean|202|36.2|6.3|0|0
Beef, topside, roasted well-done, lean and fat|244|32.8|12.5|0|0
Beer, bitter (<4% ABV)|30|0.3|0|2.2|0
Beer, bitter, best, premium|33|0.3|0|2.2|0
Beer, bitter, strong (>5% ABV)|42|0.3|0|2.2|0
Beetroot, cooked|53|1.6|0.3|11.6|2.6
Beetroot, pickled, drained|28|1.2|0.2|5.6|1.7
Beetroot, raw|36|1.7|0.1|7.6|1.9
Bele, raw|67|15.3|0.7|0|0
Betel leaves, fresh|61|6.4|0.1|8.6|
Betel nuts|339|5.2|10.2|56.7|
Bhaji, aubergine and potato|135|1.8|8.8|13.4|1.4
Bhaji, aubergine, pea, potato and cauliflower|72|2.9|2.5|10.7|2.5
Bhaji, cabbage|77|2.8|4.5|6.8|4.4
Bhaji, cabbage and pea, with butter ghee|177|3.4|14.2|9.7|4.8
Bhaji, cabbage and pea, with rapeseed oil|180|3.4|14.5|9.7|4.8
Bhaji, cabbage and potato, with butter|98|2.7|5.6|9.7|4.1
Bhaji, cabbage and potato, with rapeseed oil|106|2.2|7|9.1|2.6
Bhaji, cabbage and potato, with vegetable oil|108|2.7|6.8|9.6|4.1
Bhaji, cabbage and spinach|198|3.6|17.1|7.8|3
Bhaji, carrot, potato and pea, with butter|116|2.2|6.6|12.9|4.1
Bhaji, carrot, potato and pea, with vegetable oil|128|2.1|7.9|12.9|4.1
Bhaji, cauliflower|211|2.9|20.1|5.5|2.2
Bhaji, cauliflower and potato|106|3.3|6.8|10.1|2.3
Bhaji, cauliflower and vegetable|117|3.1|9.1|6.6|2
Bhaji, cauliflower, potato and pea, with butter|145|3.5|11.3|8.2|1.9
Bhaji, cauliflower, potato and pea, with vegetable oil|166|3.4|13.7|8.2|1.9
Bhaji, green bean|91|2.2|7.6|5|2.1
Bhaji, karela, with butter ghee|103|1.8|10.6|1.2|2.4
Bhaji, karela, with vegetable oil|103|1.8|10.6|1.2|2.4
Bhaji, mushroom|168|1.2|16.6|4.1|1.5
Bhaji, mustard leaves|85|3|6.3|4.6|
Bhaji, mustard leaves and spinach|84|3.1|6.5|3.8|
Bhaji, okra, Bangladeshi, with butter ghee|97|2.4|6.2|7.7|3.3
Bhaji, okra, Bangladeshi, with vegetable oil|97|2.4|6.4|7.7|3.3
Bhaji, okra, Islami|201|4.6|17.1|8.9|5.9
Bhaji, pea|363|5|34.6|9.3|3.8
Bhaji, potato and fenugreek leaves|222|3.7|15.9|18.8|
Bhaji, potato and green pepper|134|1.5|9|12.7|1.6
Bhaji, potato and onion|162|2.1|10.1|16.7|2.6
Bhaji, potato, onion and mushroom|211|1.7|17.3|12.1|2.2
Bhaji, potato, spinach and cauliflower|169|2.2|15.1|7.1|1.4
Bhaji, potato, with butter ghee|161|2.2|9.8|16.6|2.1
Bhaji, potato, with vegetable oil|161|2.2|10|16.6|2.1
Bhaji, spinach|83|3.3|6.9|2.5|2.4
Bhaji, spinach and potato|192|3.6|14.1|13.4|2.4
Bhaji, turnip|179|1.3|16.4|6.5|2.6
Bhaji, turnip and onion|126|1.2|10.6|7.1|2.2
Bhaji, vegetable, Punjabi, with butter|108|3.5|7.2|8.2|3.2
Bhaji, vegetable, Punjabi, with vegetable oil|120|3.5|8.6|8.2|3.2
Bhaji, vegetable, with butter|185|1.9|15.3|10.3|2.4
Bhaji, vegetable, with rapeseed oil|213|1.8|18.5|10.1|2.4
Bicarbonate of soda|0|0|0|0|0
Biryani, chicken|163|8.5|7.4|16.6|1.2
Biscuits, cheese flavoured|494|10.5|28.1|53.2|4.5
Biscuits, cookies, chocolate chip, American style|440|5.2|21.3|60.6|2.5
Biscuits, cookies, chocolate chip, standard|471|5.4|24.9|60|3
Biscuits, digestive, half coated in chocolate|488|6.3|25.7|61.8|2.1
Biscuits, digestive, plain|463|6.2|21.3|65.6|3.8
Biscuits, digestive, with oats, plain|480|6.4|22.9|66.4|7.2
Biscuits, fully coated with chocolate|506|6.4|27.2|62.8|1.7
Biscuits, fully coated with chocolate, with cream|496|5.2|28.2|59|3.1
Biscuits, fully coated with chocolate, with marshmallow|413|4.5|19|59.9|2.7
Biscuits, ginger nuts|443|4.8|15.7|75.3|2.2
Biscuits, gingernut|459|4.5|19.8|70|2.1
Biscuits, iced|406|4.8|10.8|77.1|0.6
Biscuits, jam filled|428|5.2|14.4|74|1.2
Biscuits, melting moments|564|3.4|37.1|57.8|1.2
Biscuits, oat based, chocolate, half coated|489|6.6|24.9|63.9|6
Biscuits, plain|471|6.2|22.1|66|2
Biscuits, plain, reduced fat|432|6.6|13.5|75.7|4.4
Biscuits, sandwich, cream|477|5|23.3|65.8|3.1
Biscuits, semi-sweet|444|6.4|15.1|75.4|2.7
Biscuits, short or sweet, half coated in chocolate|506|6|24.2|70.3|1.4
Biscuits, short, sweet|479|5.6|20.9|71.7|2.2
Biscuits, wholemeal|369|12.7|7.5|66.6|9.2
Black gram, chilki urad dahl, dried, split, boiled|90|8|0.4|13.6|
Black gram, duhli urad dahl, split, dried, boiled|96|8.1|0.4|15.1|
Black gram, urad gram, whole, dried, boiled|89|7.8|0.4|13.6|
Black pudding, dry-fried|297|10.3|21.5|16.6|0.2
Black pudding, raw|277|9.1|20.6|14.8|
Blackberries, raw|27|1.1|0.2|5.6|3.4
Blackberries, stewed with sugar|56|0.7|0.2|13.8|2.4
Blackberries, stewed without sugar|21|0.8|0.2|4.4|2.6
Blackberry and apple, stewed with sugar|63|0.4|0.2|15.8|1.8
Blackberry and apple, stewed without sugar|28|0.5|0.2|6.4|1.9
Blackcurrant juice drink/squash, diluted|27|0|0|7.2|0
Blackcurrant juice drink/squash, undiluted|204|0.1|0|54.2|0
Blackcurrants, raw|28|0.9|0|6.6|3.6
Blackcurrants, stewed with sugar|58|0.7|0|15|2.8
Blackcurrants, stewed without sugar|24|0.8|0|5.6|3.1
Blancmange|96|3.3|1.6|18.1|0
Bloater, grilled|251|23.5|17.4|0|0
Blueberries|40|0.9|0.2|9.1|1.5
Boal, raw|86|15.4|2.7|0|0
Bolognese sauce (with meat)|161|11.8|11.6|2.8|0.7
Bolognese sauce (with meat), made with extra lean minced beef|108|13|4.9|2.8|0.6
Bombay duck|283|61.7|4|0|0
Bombay mix|503|18.8|32.9|35.1|8.8
Bouillabaisse|139|11.3|10.5|2|0.4
Bounty bar and own brand equivalents|480|3.7|26.3|61|3.2
Brain, lamb, boiled|126|11.6|8.8|0|0
Bran, wheat|186|14.8|5.5|20.6|41.3
Brandy snaps|489|2.8|22.5|72.1|1.2
Brawn|153|12.4|11.5|0|0
Brazil nuts, kernel only|683|14.3|68.2|3.1|4.3
Bread pudding|289|5.9|7.7|48|1.2
Bread rolls, brown, crusty|255|10.3|2.8|50.4|3.5
Bread rolls, brown, soft|236|9.9|3.2|44.8|4.3
Bread rolls, malted wheat|238|10|4.2|42.7|4.4
Bread rolls, white, crusty|262|9.2|2.2|54.9|2.9
Bread rolls, white, soft|254|9.3|2.6|51.5|2.6
Bread rolls, wholemeal|244|10.4|3.3|46.1|5.5
Bread sauce, made with semi-skimmed milk, HOMEMADE|97|4|2.5|15.6|
Bread sauce, made with skimmed milk|88|4.2|1.4|15.5|0.5
Bread sauce, made with whole milk|108|4.1|3.7|15.4|0.5
Bread, brown|207|7.9|2|42.1|5
Bread, brown, toasted|266|10.1|2.6|54|6.4
Bread, ciabatta|271|10.2|3.9|52|3.3
Bread, garlic and herb|348|7|16.7|45.1|2.7
Bread, malt, fruited|295|7.8|2.3|64.9|3.5
Bread, malted wheat|237|9.6|2.3|47.4|5.3
Bread, naan|285|7.8|7.3|50.2|2.9
Bread, naan, peshwari naan and retail|251|7.6|7.9|39.8|5.6
Bread, pitta, white|255|9.1|1.3|55.1|2.3
Bread, seeded|270|9.9|7.4|43.8|6.2
Bread, soda, made with white flour|261|7.6|1.6|57.3|2.7
Bread, wheatgerm|220|11.1|3.1|39.5|5.7
Bread, white|236|8.7|2.1|48.7|2.9
Bread, white, 'with added fibre'|224|8.7|2.2|45.1|4.8
Bread, white, 'with added fibre', toasted|266|10.4|2.6|53.7|5.7
Bread, white, Danish style|228|9.1|2.7|44.5|3.1
Bread, white, French stick|263|9|1.9|56.1|3.3
Bread, white, crusty bloomer, unsliced, fresh, large|247|9.2|1.6|52.3|2.8
Bread, white, farmhouse or split tin|241|9|2|49.9|2.9
Bread, white, premium|230|8.3|2.3|47|2.8
Bread, white, sliced|219|7.9|1.6|46.1|2.5
Bread, white, sliced, fried in rapeseed oil|498|8.1|32.2|46.8|2.5
Bread, white, toasted|267|9.7|2|56.2|3
Bread, wholemeal|217|9.4|2.5|42|7
Bread, wholemeal, toasted|255|11.2|2.9|49.2|8.2
Breadfruit, boiled|119|1.6|0.4|29|
Breadfruit, raw|95|1.3|0.3|23.1|
Breadnut seeds, dried|367|8.6|1.7|73.8|14.9
Breadsticks, plain|389|10.9|8.1|72.9|3.7
Breakfast cereal, Oat, instant, flavoured, unfortified, made up with semi-skimmed milk|98|4.4|2.4|15.6|1
Breakfast cereal, Ricicles, Kellogg's|377|3.8|0.4|95.4|0.3
Breakfast cereal, Shredded Wheat, honey nut, Nestle|361|9.8|5.4|72.8|9.2
Breakfast cereal, bran flakes|333|9.6|2.2|73.3|13.4
Breakfast cereal, bran type cereal|267|12.4|3.4|49.7|24.6
Breakfast cereal, cornflakes|376|7.1|0.8|90.9|2.6
Breakfast cereal, cornflakes, crunchy / honey nut coated|384|5.3|4.2|86.6|3.8
Breakfast cereal, cornflakes, frosted|350|4.7|0.5|87|2
Breakfast cereal, cornflakes, unfortified|378|7.1|0.8|91.4|2.6
Breakfast cereal, crunchy clusters type, without nuts, unfortified|399|7.2|11.6|71|7.2
Breakfast cereal, crunchy/crispy muesli type cereal, with nuts, unfortified|450|8.4|20.5|61.9|7.9
Breakfast cereal, fruit and fibre type|348|8|5.8|70.3|8.6
Breakfast cereal, honey loops and hoops, including Honey and Nut Cheerios|349|6.6|3.1|78.7|4.3
Breakfast cereal, instant hot oat, plain, raw|352|11|7.3|64.6|8.5
Breakfast cereal, malted flake|373|11.8|1.4|83.4|3
Breakfast cereal, malted wheat|339|8.7|2.3|75.7|8.6
Breakfast cereal, multigrain hoops|368|7.9|3.8|80.7|5.7
Breakfast cereal, oat, instant, plain, cooked, made up with semi-skimmed milk|95|4.9|2.5|14.2|2
Breakfast cereal, puffed wheat, honey coated|355|4.7|1.2|86.8|3.1
Breakfast cereal, puffed wheat, unfortified|341|13.2|2|72|7.8
Breakfast cereal, rice, chocolate flavoured|375|4.6|2.3|89.6|2
Breakfast cereal, rice, toasted/crisp|374|5.7|1|91.2|0.7
Breakfast cereal, shredded wheat type with fruit, unfortified|326|8.4|1.7|74|8.8
Breakfast cereal, shredded wheat type, unfortified|333|10.9|2.5|71.2|12.2
Breakfast cereal, wheat and multigrain, chocolate flavoured|375|6.5|4.1|83.2|6.3
Breakfast cereal, wheat biscuits, Weetabix type|332|10.5|1.9|72.7|9.7
Breakfast cereal, wheat biscuits, Weetabix type, unfortified|332|10.5|1.9|72.7|9.7
Bream, Sea, raw|96|17.5|2.9|0|0
Broccoli in cheese sauce, made with semi-skimmed milk|118|7.3|7.5|5.9|2.7
Broccoli in cheese sauce, made with skimmed milk|114|7.3|6.9|5.9|2.5
Broccoli in cheese sauce, made with whole milk|124|7.3|8.2|5.8|2.5
Broccoli, green, boiled|28|3.3|0.5|2.8|2.8
Broccoli, green, boiled in salted water|28|3.3|0.5|2.8|2.8
Broccoli, green, raw|34|4.3|0.6|3.2|4
Broccoli, green, steamed|34|4.1|0.5|3.5|3.8
Broccoli, purple sprouting, boiled|19|2.1|0.6|1.3|2.3
Broccoli, purple sprouting, raw|35|3.9|1.1|2.6|3.5
Brown fruity sauce|98|1.2|0.1|22.2|0.7
Brown sauce, reduced salt/sugar|88|0.7|0.1|20|0.7
Brownies, chocolate|506|6.2|30.8|54.3|1.7
Brussels sprouts, boiled|32|3.1|0.4|4.2|3.2
Brussels sprouts, raw|42|3.5|1.4|4.1|4.1
Bubble and squeak, fried in rapeseed oil|126|1.7|9|10.1|1.9
Bubble and squeak, fried in sunflower oil|128|1.7|9.1|10.2|1.9
Buckwheat, groats|364|8.1|1.5|84.9|2.1
Build up, powder, shake, assorted flavours|325|20.5|0.7|63|8.2
Build-up powder, soup, assorted flavours|407|14.4|14.9|57.3|6.5
Burger, Big Mac|232|13.1|11.2|20.9|1.9
Burger, Quarter Pounder with cheese|263|16.3|13.2|21.2|1.6
Burger, Whopper|223|10.4|12.1|19.2|1.2
Burger, beef, 62-85% beef, raw|219|15.9|15.2|4.9|0.7
Burger, beef, 62-85%, beef, grilled|229|18.3|13.8|8.5|0.6
Burger, beef, 98-99% beef, fried in vegetable oil|329|28.5|23.9|0.1|0.7
Burger, beef, 98-99% beef, grilled|326|26.5|24.4|0.1|0.7
Burger, beef, 98-99% beef, raw|291|17.1|24.7|0.1|0.5
Burger, beef, fried in rapeseed oil|297|23.9|21.9|1.1|0.3
Burger, beef, grilled|288|25|20.3|1.1|0.3
Burger, beef, with bun, fried in rapeseed oil|291|21|18.6|10.3|0.2
Burger, beef, with bun, grilled|283|21.9|17.4|10.3|0.4
Burger, cheeseburger|254|13.6|10.4|28.3|1.4
Burger, chicken|235|12.5|10.8|23.4|1.3
Burger, chicken/turkey, coated, grilled|266|14.2|15.5|18.7|0.8
Burger, hamburger|246|13.5|8.3|31.2|1.8
Butter, salted|744|0.6|82.2|0.6|0
Butter, spreadable (75-80% fat)|715|0.4|79.1|0.5|0
Butter, spreadable, light (60% fat)|547|0.5|60.2|0.8|0
Butter, unsalted|744|0.6|82.2|0.6|0
Butteroil, unsalted|896|0.6|99.3|0|0
Cabbage leaves, stuffed with lamb and rice|100|7.1|4.2|8.3|1.5
Cabbage, Chinese, raw|12|1|0.2|1.4|1.2
Cabbage, boiled|17|1.1|0.2|2.8|2.2
Cabbage, green, boiled|17|1.5|0.2|2.3|2.2
Cabbage, green, raw|27|2.4|0.2|4.1|4.1
Cabbage, raw|26|1.8|0.2|4.4|3.5
Cabbage, red, boiled|15|0.8|0.3|2.3|2.3
Cabbage, red, cooked with apple|57|0.9|2.6|7.9|0.1
Cabbage, red, raw|21|1.1|0.3|3.7|2.9
Cabbage, white, boiled|16|0.8|0.1|3.2|2.1
Cabbage, white, raw|24|1.2|0.1|4.8|3
Cake bars, chocolate|430|5|21.6|57.5|1.9
Cake rusks|452|8.7|23.1|55.7|1.6
Cake, Swiss roll|286|7.4|4.2|58.4|0.8
Cake, Swiss rolls, chocolate covered and filled|414|4.5|22.7|51|3.1
Cake, battenberg|354|4.4|9.9|65.9|1.5
Cake, carrot, iced|374|4.2|20.2|46.8|1.9
Cake, carrot, with topping|346|4|21.1|37.7|1.5
Cake, cherry|398|5|14.4|66.5|1.2
Cake, chocolate fudge|358|5.2|14.3|55.7|1.9
Cake, chocolate, not filled|438|7.3|24.1|51.3|1.8
Cake, chocolate, with butter icing|452|5.8|25.2|53.8|1.4
Cake, chocolate, with filling and icing|413|4.5|23.7|48.6|2.9
Cake, coconut|423|6.7|22.1|52.6|2.6
Cake, fruit|334|4.5|12.1|55.2|3
Cake, fruit, rich|349|4|11.1|61.5|1.5
Cake, fruit, rich, iced|355|3.7|9.6|67|1.3
Cake, fruit, wholemeal|366|5.8|14.1|52.4|2.4
Cake, lardy|369|6.7|15.7|53.7|2.3
Cake, loaf|323|3.3|11|56.2|1.4
Cake, sponge|463|6.4|26.4|53.1|1.1
Cake, sponge, fatless|292|9.9|5.6|53.9|1.2
Cake, sponge, soft iced|368|4.8|15.8|55|1.3
Cake, sponge, with butter icing|476|4.5|27.3|56.2|0.8
Cake, sponge, with dairy cream and jam, frozen|280|4.3|10.9|43.9|2.7
Cake, sponge, with jam and butter cream|354|3.7|14.8|55.1|1.2
Cakes from 'healthy eating' ranges|257|3.3|2.5|58.8|2.6
Cakes, crispie|460|5.5|18|73.7|2.1
Cakes, fancy iced, individual|381|3.3|16.8|57.6|1.1
Calamari, coated in batter, baked|288|8.5|17.5|25.9|1.9
Callaloo and cho cho|77|1.9|6.6|2.6|1.6
Callaloo and okra|73|1.8|6.4|2.2|1.6
Cannelloni, spinach|140|5.2|6.9|15.4|0.8
Cannelloni, vegetable|155|4.9|8.5|15.5|0.7
Caramel bars and sweets, chocolate covered|493|4.2|23.6|70.2|0.7
Carbonnade of Beef|134|12.7|6.5|5.2|0.8
Carp, raw|112|17.5|4.7|0|0
Carrot juice|24|0.5|0.1|5.7|0.6
Carrots, old, boiled|29|0.5|0.5|6|2.8
Carrots, old, microwaved|32|0.6|0.2|7.5|2.8
Carrots, old, raw|34|0.5|0.4|7.7|3.9
Carrots, young, boiled|22|0.6|0.4|4.4|2.3
Carrots, young, canned in water, re-heated, drained|20|0.5|0.3|4.2|2.6
Carrots, young, raw|30|0.7|0.5|6|2.4
Cashew fruit|33|0.9|0.4|6.8|
Cashew nuts, kernel only, plain|573|17.7|48.2|18.1|3.2
Cashew nuts, kernel only, roasted and salted|611|20.5|50.9|18.8|4.3
Cassava, baked|155|0.7|0.2|40.1|1.7
Cassava, boiled|130|0.5|0.2|33.5|1.4
Cassava, frozen, raw|140|0.6|0.2|36.3|1.6
Cassava, raw|142|0.6|0.2|36.8|1.6
Cassava, steamed|142|0.6|0.2|36.8|1.6
Casserole, bean and mixed vegetable|42|2.7|0.7|6.6|1.9
Casserole, bean and root vegetable|48|3|0.6|8.4|1.8
Casserole, beef, made with cook-in sauce|137|15|6.6|4.8|0.7
Casserole, pork and apple|100|11|2.9|7.5|0.5
Casserole, pork, made with cook-in sauce|154|17|7.9|4|0.7
Casserole, rabbit|97|11.4|4.8|2.2|0.6
Casserole, sausage|165|11.9|10.9|5.2|1.6
Casserole, sweet potato and green banana|181|1.2|6.5|31.2|1.6
Casserole, vegetable|52|2.1|0.4|10.6|2.4
Catfish, raw|96|17.6|2.8|0|0
Catfish, steamed|119|21.4|3.7|0|0
Cauliflower cheese|88|4.2|5.8|5|1.6
Cauliflower cheese, made with semi-skimmed milk|97|5.3|5.9|6.2|1.3
Cauliflower cheese, made with skimmed milk|94|5.3|5.6|6.2|1.3
Cauliflower cheese, made with whole milk|102|5.3|6.4|6.1|1.3
Cauliflower in white sauce, made with semi-skimmed milk|63|2.7|3.2|6|1.4
Cauliflower in white sauce, made with skimmed milk|58|2.8|2.8|6|1.4
Cauliflower in white sauce, made with whole milk|72|2.7|4.2|6.2|1.4
Cauliflower with onions and chilli pepper|55|1.8|3.4|4.6|2
Cauliflower, boiled|29|1.9|0.9|3.5|1.9
Cauliflower, raw|30|2.5|0.4|4.4|1.8
Caviare, bottled in brine, drained|92|10.9|5.4|0|0
Celeriac, boiled|15|0.9|0.5|1.9|3.2
Celeriac, raw|18|1.2|0.4|2.3|3.7
Celery, boiled|5|0.3|0.1|0.8|0.8
Celery, raw|9|0.5|0.1|1.4|1.5
Cereal bars, with fruit and/or nuts, no chocolate, unfortified|354|5.6|10.7|62.9|6.2
Cereal bars, with fruit and/or nuts, with chocolate, unfortified|436|6|18.3|66|5.1
Chapatis, made with fat|328|8.1|12.8|48.3|
Chapatis, made without fat|202|7.3|1|43.7|
Chard, Swiss, boiled|20|1.9|0.1|3.2|
Chard, Swiss, raw|19|1.8|0.2|2.9|
Cheese and onion rolls, pastry|327|8.2|20|30.4|2.9
Cheese pudding|170|10.6|9.3|11.7|0.3
Cheese sauce, made with semi-skimmed milk|182|8.2|12.8|9|0.7
Cheese sauce, made with skimmed milk|172|8.2|11.6|9.1|0.2
Cheese sauce, made with whole milk|197|8.2|14.6|8.9|0.2
Cheese sauce, packet mix, made up with semi-skimmed milk|106|5.8|5.2|9.7|0.2
Cheese sauce, packet mix, made up with skimmed milk|79|5.6|2.4|9.2|
Cheese sauce, packet mix, made up with whole milk|108|5.5|5.7|9|
Cheese spread, plain|237|11.3|18.6|6.5|0
Cheese spread, plain, reduced fat|154|15|7.2|7.9|0
Cheese straws/twists|510|14.1|30.3|48.3|2.5
Cheese, Brie, with outer rind removed|343|20.3|29.1|0|0
Cheese, Caerphilly|375|23.2|31.3|0.1|0
Cheese, Camembert|290|21.5|22.7|0|0
Cheese, Cheddar type, '30% less fat'|314|27.9|22.1|0.8|0
Cheese, Cheddar type, half fat|273|32.7|15.8|0|0
Cheese, Cheddar, English|416|25.4|34.9|0.1|0
Cheese, Danish blue|342|20.5|28.9|0|0
Cheese, Derby|402|24.2|33.9|0.1|0
Cheese, Dolcelatte, rind removed|394|18|35.8|0|0
Cheese, Double Gloucester|413|24.4|35|0.1|0
Cheese, Edam|341|26.7|26|0|0
Cheese, Emmental|399|30.2|30.9|0|0
Cheese, Feta|250|15.6|20.2|1.5|0
Cheese, Gouda|377|25.3|30.6|0|0
Cheese, Gruyere|409|27.2|33.3|0|0
Cheese, Halloumi|313|23.9|23.5|1.7|0
Cheese, Lancashire|382|24.1|31.7|0.1|0
Cheese, Mascarpone|435|4.6|44.5|4.3|0
Cheese, Mozzarella, fresh|257|18.6|20.3|0|0
Cheese, Paneer|328|26|24.5|0.9|0
Cheese, Parmesan, fresh|415|36.2|29.7|0.9|0
Cheese, Port Salut, St Paulin type|333|25.5|25.7|0|0
Cheese, Quark|74|14.6|0|4|0
Cheese, Red Leicester|403|25|33.6|0.1|0
Cheese, Red Windsor|401|24.4|33.7|0|0
Cheese, Ricotta|144|9.4|11|2|0
Cheese, Roquefort|375|19.7|32.9|0|0
Cheese, Sage Derby|402|24.2|33.9|0.1|0
Cheese, Stilton, blue|410|23.7|35|0.1|0
Cheese, Stilton, white|362|19.9|31.3|0.1|0
Cheese, Wensleydale|381|23.7|31.8|0.1|0
Cheese, White Cheshire|380|23.4|31.8|0.1|0
Cheese, cottage, plain|103|9.4|6|3.1|0
Cheese, cottage, plain, reduced fat|68|10.6|1.5|3.3|0
Cheese, goats milk, full fat, soft, white rind|320|21.1|25.8|1|0
Cheese, hard|411|24.9|34.5|0.1|0
Cheese, processed, plain|297|17.8|23|5|0
Cheese, processed, slices, reduced fat|190|16.7|9.6|9.7|0
Cheese, processed, smoked|303|20.5|24.5|0.2|0
Cheese, spreadable, full fat, soft, white|252|5.3|24.4|3|0
Cheese, spreadable, medium fat, soft, white|153|9.8|11.2|3.5|0
Cheese, spreadable, soft white, low fat|99|11.9|3.6|5|0
Cheese, white|381|23.7|31.8|0.1|0
Cheesecake|325|6.2|22.8|25.4|0.6
Cheesecake, fruit, frozen|294|4|16.2|35.2|1
Cheesecake, fruit, individual|264|6.1|12.3|34.5|1.6
Chelsea buns|361|7.8|12.5|57.8|1.6
Cherries, West Indian|24|0.4|0.4|5|
Cherries, flesh and skin, raw|63|1.2|0.4|14.6|1.9
Cherries, glace|294|0.4|0|78.1|0.9
Cherries, stewed with sugar|82|0.7|0.1|21|0.7
Cherries, stewed without sugar|42|0.8|0.1|10.1|0.8
Chervil, dried|237|23.2|3.9|37.8|
Chestnuts, dried|319|3.7|5.1|69|7.7
Chestnuts, kernel only, raw|170|2|2.7|36.6|4.1
Chevda/chevra/chewra|487|18.6|31.8|35.5|4.2
Chicken breast/steak, coated, baked|234|17.7|11.6|15.8|0.8
Chicken chasseur|78|13.5|1.5|2.3|0.2
Chicken fricassee|115|10|6.1|2.8|0.5
Chicken fricassee, reduced fat|101|10.2|4.2|3.2|0.5
Chicken in white sauce, made with semi-skimmed milk|156|17|7.7|5|0.1
Chicken in white sauce, made with whole milk|168|17|9|5.2|0.1
Chicken pieces, coated|267|18.5|14.1|17.6|1.3
Chicken portions, battered, deep fried|233|24.8|12.8|4.8|2.9
Chicken satay|191|21.7|10.3|3|2
Chicken slices|114|23.2|1.5|2|0.3
Chicken soup, cream of, canned, condensed, as served|43|1.3|2.9|3|0
Chicken wings, marinated, meat and skin, barbecued|274|27.4|16.6|4.1|0.5
Chicken, breast, casseroled, meat and skin|184|26.9|8.5|0|0
Chicken, breast, casseroled, meat only|160|28.4|5.2|0|0
Chicken, breast, grilled with skin, meat only|147|29.8|3.1|0|0
Chicken, breast, grilled without skin, meat only|148|32|2.2|0|0
Chicken, breast, grilled, meat and skin|173|28.9|6.4|0|0
Chicken, breast, strips, stir-fried in corn oil|161|29.7|4.6|0|0
Chicken, corn-fed, raw, dark meat only|143|19.5|7.2|0|0
Chicken, corn-fed, raw, light meat only|118|23|2.8|0|0
Chicken, corn-fed, raw, meat only|129|21.4|4.8|0|0
Chicken, corn-fed, roasted, dark meat only|185|24|9.8|0|0
Chicken, corn-fed, roasted, light meat only|141|25.8|4.2|0|0
Chicken, corn-fed, roasted, meat only|164|24.9|7.2|0|0
Chicken, dark meat, raw|109|20.9|2.8|0|0
Chicken, dark meat, roasted|196|24.4|10.9|0|0
Chicken, drumsticks, casseroled, meat and skin|217|22.3|14.2|0|0
Chicken, drumsticks, casseroled, meat only|185|24.3|9.7|0|0
Chicken, drumsticks, roasted, meat and skin|185|25.8|9.1|0|0
Chicken, drumsticks, roasted, meat only|152|26.6|5.1|0|0
Chicken, leg quarter, casseroled, meat and skin|217|22.9|13.9|0|0
Chicken, leg quarter, casseroled, meat only|176|25|8.4|0|0
Chicken, leg quarter, raw, meat and skin|193|18.3|13.3|0|0
Chicken, leg quarter, roasted, meat and skin|236|20.9|16.9|0|0
Chicken, light meat, raw|106|24|1.1|0|0
Chicken, light meat, roasted|153|30.2|3.6|0|0
Chicken, meat, raw|108|22.3|2.1|0|0
Chicken, meat, roasted|177|27.3|7.5|0|0
Chicken, portions, not coated, deep-fried, meat and skin|259|26.9|16.8|0|0
Chicken, skin, casseroled|407|13.4|39.3|0|0
Chicken, skin, raw|474|9.7|48.3|0|0
Chicken, skin, roasted/grilled, dry|501|21.5|46.1|0|0
Chicken, skin, roasted/grilled, moist|452|17|42.6|0|0
Chicken, stir-fried with mushrooms and cashew nuts|160|18.4|7|4.8|0.9
Chicken, stir-fried with peppers in black bean sauce|124|19|4.2|2.7|0.6
Chicken, stir-fried with rice and vegetables, reheated|132|6.5|4.6|17.1|1.3
Chicken, thighs, casseroled, meat and skin|233|21.5|16.3|0|0
Chicken, thighs, casseroled, meat only, diced|180|25.6|8.6|0|0
Chicken, whole, corn-fed, raw, meat and skin|218|18.8|15.9|0|0
Chicken, whole, corn-fed, roasted, meat and skin|215|24|13.2|0|0
Chicken, whole, raw, meat and skin|201|19.1|13.8|0|0
Chicken, whole, roasted, meat and skin|218|26.3|12.5|0|0
Chicken, wing quarter, casseroled, meat and skin|210|24.4|12.5|0|0
Chicken, wing quarter, casseroled, meat only|164|26.9|6.3|0|0
Chicken, wing quarter, raw, meat and skin|193|20.3|12.4|0|0
Chicken, wing quarter, roasted, meat and skin|226|24.8|14.1|0|0
Chicken/turkey pasties/slices, puff pastry|289|8.1|18.5|23.9|2.9
Chicken/turkey pieces, coated, baked|256|14.4|13.9|19.6|2.3
Chicory, pale variety, boiled|7|0.6|0.3|2.1|1.1
Chicory, pale variety, raw|11|0.5|0.6|2.8|0.9
Chilli con carne|120|9.2|7.5|4.4|1.1
Chilli con carne, reheated|96|7.7|4.3|7.1|1.4
Chilli con carne, reheated, with rice|116|5.8|2.7|18.1|0.8
Chilli sauce|40|1.3|0.8|7.3|2.2
Chilli, Quorn|83|5.3|3.6|6.9|2.6
Chilli, bean and lentil|92|5.3|2.5|13.2|
Chilli, vegetable|49|2.5|0.8|8.6|2.6
Chital, raw|90|18.1|1.9|0|0
Chives, fresh|27|3.3|0.7|1.9|2.5
Cho cho fritters, fried in rapeseed oil|192|4.7|12.4|16.6|0.7
Cho cho, boiled|14|0.5|0.1|2.9|0.9
Cho cho, raw|17|0.7|0.1|3.7|1.1
Chocolate covered bar with caramel and cereal|501|5.2|25.8|66.2|1.9
Chocolate covered caramel and biscuit fingers|495|5|23.6|70|2.5
Chocolate covered wafer biscuit|509|5.5|28.6|61.1|2.7
Chocolate nut spread|549|6.2|33|60.5|3
Chocolate nut sundae|271|2.6|15|33.5|
Chocolate spread|575|3.3|37.7|59.4|2
Chocolate, dark, with crème or mint fondant centres|431|3.7|16.3|71.9|4.7
Chocolate, fancy and filled|447|4.9|21.3|62.9|1.3
Chocolate, milk|519|7.3|31.1|56|2.3
Chocolate, plain|510|5|28|63.5|2.5
Chocolate, white|529|8|30.9|58.3|
Chorizo|395|24|32.2|2.4|1
Choux buns|395|5.3|34.1|17.9|0.8
Chow mein, beef, reheated|136|6.7|6|14.7|1.8
Chow mein, chicken|147|8.5|7.2|12.7|1.5
Chow mein, pork and chicken|72|9.2|1.9|5.8|0.6
Chutney, apple|190|0.8|0.2|49.2|0.7
Chutney, mango, sweet|189|0.7|0.1|48.3|
Chutney, tomato|128|1.2|0.2|31|1.4
Cider, dry|36|0|0|2.6|0
Cider, low alcohol|17|0|0|3.6|0
Cider, strong|68|0|0|7.3|0
Cider, sweet|42|0|0|4.3|0
Citrus fruit, soft/easy peelers|41|0.7|0.2|9.6|1.5
Cockles, boiled|53|12|0.6|0|0
Coco fritters, fried in rapeseed oil|322|4.7|22.5|26.1|1.9
Cocoa butter|896|0|99.5|0|0
Cocoa powder|312|18.5|21.7|11.5|12.1
Cocoa powder, made up with semi-skimmed milk|58|3.7|2|6.7|0.2
Cocoa powder, made up with skimmed milk|46|3.7|0.6|6.7|0.2
Cocoa powder, made up with whole milk|74|3.6|3.9|6.6|0.2
Coconut ice|369|1.8|12.3|67.1|2.6
Coconut milk|22|0.3|0.3|4.9|0
Coconut milk, reduced fat|79|0.7|7.7|2|0.1
Coconut, desiccated|604|5.6|62|6.4|13.7
Coconut, fresh|351|3.2|36|3.7|7.3
Cod, baked|100|23.9|0.5|0|0
Cod, dried, salted, boiled|138|32.5|0.9|0|0
Cod, grilled|106|24.6|0.8|0|0
Cod, in batter, baked|229|12.3|11.8|19.7|1.5
Cod, in batter, fried|240|16.8|14.7|10.7|0.5
Cod, in batter, fried in rapeseed oil|285|12.6|17.9|19.5|1.5
Cod, in batter, fried in sunflower oil|240|16.8|14.7|19.5|0.5
Cod, in breadcrumbs, baked|204|13.7|8.3|19.8|1.9
Cod, microwaved|98|23.5|0.4|0|0
Cod, poached in milk, butter and salt added|94|20.9|1.1|0|0
Cod, raw|75|17.5|0.6|0|0
Cod, salted and smoked, raw|79|18.3|0.6|0|0
Cod, steamed|98|22.8|0.8|0|0
Coffee and chicory essence, with water|9|0.1|0|2.4|0
Coffee, Irish|125|0.4|8.8|2.7|0
Coffee, cappuccino, latte|27|2|0.8|3.2|0
Coffee, infusion|2|0.2|0|0.3|0
Coffee, infusion, strong|2|0.2|0|0.3|0
Coffee, infusion, weak|2|0.2|0|0.3|0
Coffee, infusion, with semi-skimmed milk|7|0.6|0.2|0.7|0
Coffee, infusion, with single cream|14|0.4|1.2|0.3|0
Coffee, infusion, with whole milk|7|0.5|0.4|0.5|0
Coffee, instant, made up with water|0|0|0|0|0
Coffee, instant, made up with water and semi-skimmed milk|7|0.6|0.2|0.7|0
Coffee, instant, made up with water and whole milk|8|0.5|0.4|0.6|0
Coffee, powder, instant|75|14.6|0|4.5|0
Coffeemate, whitener powder|534|2.1|34.5|57.3|0
Cola|41|0|0|10.9|0
Cola, diet|1|0|0|0|0
Cole leaves, dried, boiled|19|1.7|0.8|1.2|2.1
Coleslaw, not low calorie|173|0.8|16.3|6|1.2
Coleslaw, with reduced calorie dressing|110|0.9|9.1|6.5|1.6
Coley, baked|111|24.4|1.5|0|0
Coley, grilled|105|27.2|1.4|0|0
Coley, poached|114|25|1.5|0|0
Coley, raw|82|18|1.1|0|0
Coley, steamed|105|23|1.4|0|0
Complan powder, original and sweet|438|15.6|14.7|64.8|0
Complan powder, savoury|439|16.1|15.6|62.5|0.2
Complan powder, savoury, made up with water|97|3.6|3.5|13.9|0
Complan powder, sweet, made up with semi-skimmed milk|132|6.1|4.5|17.8|0
Complan powder, sweet, made up with skimmed milk|122|6.1|3.4|17.9|0
Complan powder, sweet, made up with water|98|3.5|3.3|14.6|0
Complan powder, sweet, made up with whole milk|145|6.1|6|17.7|0
Coo-coo|99|2.4|1.8|17.7|0.7
Cooking fat, compound, not polyunsaturated|900|0|100|0|0
Coq au vin|188|11|11|3.3|0.2
Coriander leaves, dried|279|21.8|4.8|41.7|
Coriander leaves, fresh|18|2.1|0.5|1.2|2.8
Corn fritters, fried in rapeseed oil|287|5.8|15.2|32.9|2.5
Corn pudding|78|4.7|2.9|8.9|1.6
Corn snacks|526|6|30.4|60.8|1.3
Corned beef hash|141|10.5|5.9|12.3|1.3
Corned beef, canned|205|25.9|10.9|1|0
Cornetto type ice cream cone|292|3.5|14.4|39.6|1.2
Cornish pasty|287|6.7|19.2|27.8|2.5
Cornmeal, sifted|368|9.4|3.3|73.1|2.2
Coronation chicken|362|16.6|31.4|3.5|0.2
Coronation chicken, reduced fat|216|16.6|14.8|4.2|0.2
Courgette, boiled|15|1.3|0.3|1.8|0.8
Courgette, dried|280|23.3|3.6|41.2|9
Courgette, fried in butter|63|2.6|4.8|2.6|1.2
Courgette, fried in corn oil|63|2.6|4.8|2.6|1.2
Courgette, fried in rapeseed oil|63|2.6|4.8|2.6|1.2
Courgette, raw|16|1.3|0.2|2.3|0.5
Courgette, roasted in rapeseed oil|39|2|1.9|3.5|0.8
Courgettes with eggs|112|3.9|9.7|2.2|0.9
Couscous, plain, cooked|178|7.2|1|37.5|2.2
Couscous, plain, raw|364|12|2.1|79.2|3.7
Crab, brown meat, purchased cooked|145|18.8|7.8|0|0
Crab, canned in brine, drained|77|18.1|0.5|0|0
Crab, purchased cooked|115|19.7|4.1|0|0
Crab, white meat, purchased cooked|85|20.5|0.3|0|0
Crackers, wholemeal|421|9.8|10.5|76.7|5.4
Cranberries|15|0.4|0.1|3.4|3
Cranberry fruit juice drink|45|0|0|12.1|0
Crayfish, raw|67|14.9|0.8|0|0
Cream crackers|445|8.9|16.4|69.7|3.9
Cream of tartar|239|0|0|0|0
Cream substitute, double|345|2.6|35.7|3.6|0.2
Cream substitute, single|158|3.1|14.5|4|
Cream, dairy, UHT, canned spray, 85% cream|252|1.9|24.2|7.2|0
Cream, dairy, UHT, half fat, canned spray|196|2.8|17.3|7.6|0
Cream, dairy, extra thick (24% fat)|236|2.9|23.5|3.4|0
Cream, fresh, clotted|586|1.6|63.5|2.3|0
Cream, fresh, double, including Jersey cream|496|1.6|53.7|1.7|0
Cream, fresh, single|193|3.3|19.1|2.2|0
Cream, fresh, whipping|381|2|40.3|2.7|0
Cream, half, fresh|148|3|13.3|4.3|0
Creme caramel|104|3|1.6|20.6|
Creme egg|425|4|15.9|71|0.5
Creme fraiche, full fat|378|2.2|40|2.4|0
Creme fraiche, half fat|162|2.7|15|4.4|0
Crispbread, rye|284|8.6|1.4|63.4|20
Croissants|373|8.3|19.7|43.3|3.1
Crumble, apple|201|1.7|6.4|35|0.8
Crumble, fruit|195|2|6.4|34.5|1.7
Crumble, fruit, wholemeal|198|2.5|7.3|32.7|2.6
Crumble, vegetable, with tinned tomatoes|174|3.1|9.6|20.1|1.8
Crumble, vegetable, with tinned tomatoes, wholemeal|170|3.6|9.7|18.1|2.8
Crumble, vegetable, with white sauce|165|4.9|7.9|19.6|1.9
Crumble, vegetable, with white sauce, wholemeal|171|5.4|7.9|20.8|2.4
Crumble, with pie filling|207|1.9|6.6|37.2|0.7
Crumpets, toasted|207|6.9|1|45.4|3.1
Crème caramel|157|5.1|3.3|28.7|0
Cucumber, raw, flesh and skin|14|1|0.6|1.2|0.7
Curly kale, boiled|26|2.7|1.3|1|3.5
Curly kale, raw|33|3.4|1.6|1.4|3.1
Currant buns|280|8|5.6|52.6|2.9
Currant buns, toasted|311|8.9|6.2|58.4|3.2
Currants|267|2.3|0.4|67.8|1.9
Curry leaves, fresh|97|7.9|1.3|13.3|
Curry paste|253|4.7|21.3|11.3|6.8
Curry powder|233|9.5|10.8|26.1|23
Curry powder, mixed flavours|316|13|13.9|34.7|
Curry, Bombay potato|118|1.8|6.7|13.8|1.9
Curry, Prawn bhuna|120|8.6|8.7|1.8|2.5
Curry, Prawn madras|115|7.8|8.3|2.5|2.4
Curry, Thai, stir-fry vegetable and restaurant|101|3.8|8.2|3.3|3.1
Curry, almond|328|5.7|33.4|3.3|1.9
Curry, beef|209|17.7|15.4|1.2|0.1
Curry, beef and spinach|94|11.4|4.4|3.6|0.8
Curry, beef, reduced fat|139|18.8|7.1|1.3|1
Curry, beef, reheated|137|13.5|6.6|6.3|2.4
Curry, beef, reheated, with rice|147|9.5|4.6|18.2|1.8
Curry, bhindi subji|71|2.9|4.6|4.9|7.2
Curry, black gram, whole and red kidney bean|94|4.5|5|8.4|
Curry, black gram, whole, Bengali|76|4.4|2.8|8.5|
Curry, black gram, whole, Gujerati|154|8.4|6.7|15.3|
Curry, black-eye bean|139|8.1|4.4|18.4|2.8
Curry, black-eye bean, Punjabi|111|6|4|13.7|2.4
Curry, cabbage, masala|83|1.7|4.9|8.1|3.2
Curry, cauliflower and potato|60|2.6|2|6.7|2.1
Curry, chick pea dahl and spinach, with butter|182|6.4|12|12.9|
Curry, chick pea dahl and spinach, with vegetable oil|201|6.3|14.2|12.8|
Curry, chick pea dhal|152|7.9|6.1|17.8|
Curry, chick pea, UK type|109|5.9|3.5|14.3|3.3
Curry, chick pea, whole and potato|119|5.9|5.4|12.6|2.4
Curry, chick pea, whole and tomato, Gujerati, with butter ghee|237|7.7|14.4|20.1|4.2
Curry, chick pea, whole and tomato, Gujerati, with vegetable oil|238|7.7|14.7|20.1|4.2
Curry, chick pea, whole and tomato, Punjabi, with butter|107|5.6|4.3|12.4|2.9
Curry, chick pea, whole and tomato, Punjabi, with vegetable oil|112|5.6|4.9|12.4|2.9
Curry, chick pea, whole, Gujerati type|183|9.7|7.6|21.8|4.7
Curry, chicken|145|11.7|9.8|2.5|2.2
Curry, chicken balti|105|10.5|5|4.8|2
Curry, chicken korma|127|14.6|5.1|4.6|0.7
Curry, chicken tandoori, reheated|214|27.4|10.8|2|0.8
Curry, chicken tikka masala, reheated|156|12.4|9.8|4.9|1.4
Curry, chicken vindaloo|192|18.5|12.5|2.6|0.7
Curry, chicken vindaloo, reduced fat|121|19.6|4.1|2.7|0.3
Curry, chicken, Thai green and restaurant|119|8.8|8.7|1.5|2.6
Curry, chicken, made with cook-in sauce|144|18.6|5.4|5.5|1.5
Curry, chicken, reheated|149|12.1|8.9|5.4|1.5
Curry, chicken, reheated with rice|154|8.5|5.8|18.2|1.3
Curry, courgette and potato|96|1.8|5.9|9.6|1.2
Curry, dudhi, kofta|111|2.6|6.9|9.3|
Curry, egg and potato|138|7.5|9.3|6.5|1.1
Curry, egg, in sweet sauce, UK type|112|6.3|7.3|5.9|0.8
Curry, egg, with butter|135|5.4|10.6|4.7|1.4
Curry, egg, with rapeseed oil|149|5.3|12.2|4.7|1.4
Curry, fish|139|11.3|9.6|1.9|2.1
Curry, fish and vegetable, Bangladeshi|118|9.1|8.7|1.4|0.5
Curry, fish, Bangladeshi|125|12.4|8|1.5|0.8
Curry, green bean, masala|130|1.7|12.5|4.4|3.1
Curry, haddock, Bengali|263|11.4|22|4.2|1.1
Curry, herring, Bengali|327|11.4|29.6|4.2|1.1
Curry, karela|111|1.6|9.7|4.6|1.2
Curry, lamb biryani|195|7.1|9.2|20.9|0.6
Curry, lamb biryani, reduced fat|150|7.4|3.7|21.9|0.6
Curry, lamb rogan josh|149|14.4|9.1|3.9|1.8
Curry, lamb vindaloo|199|19.8|12.9|2.7|0.9
Curry, lamb, made with cook-in sauce|242|15.5|17.7|5.5|1.5
Curry, lentil, red/masoor dahl and mung bean dahl|116|4.8|6.7|10.1|
Curry, lentil, red/masoor dahl and tomato, Punjabi|93|3.2|5.5|8.5|1.3
Curry, lentil, red/masoor dahl and tomato, with butter|104|4.3|5.3|10.6|1
Curry, lentil, red/masoor dahl and tomato, with vegetable oil|113|4.3|6.3|10.6|1
Curry, lentil, red/masoor dahl and vegetable, UK type|112|5.7|3.8|14.8|1.8
Curry, lentil, red/masoor dahl, Punjabi|141|7.2|4.6|19.3|2
Curry, lentil, red/masoor dahl, mung bean dahl and tomato|92|4.4|4.3|9.7|1.6
Curry, lentil, red/masoor dahl, with butter|161|7.6|6.6|19.3|1.9
Curry, lentil, red/masoor dahl, with vegetable oil|173|7.6|7.9|19.2|1.9
Curry, lentil, whole/masoor, Gujerati|137|6.5|5.3|17|1.6
Curry, lentil, whole/masoor, Punjabi|148|5.7|8.3|13.9|1.3
Curry, mung bean dahl and spinach|102|7.8|2.9|12.3|
Curry, mung bean dahl and tomato|95|5.6|3.6|11.2|2.6
Curry, mung bean dahl, Bengali|74|4.2|3.4|7.4|
Curry, mung bean, whole and turnip leaves|169|4.4|14.4|6.2|
Curry, mung bean, whole, Gujerati|126|6|5.9|13.2|2.7
Curry, mung bean, whole, Punjabi|74|4.2|2.8|8.8|1.9
Curry, pea and potato|147|2.5|11|10.2|2.8
Curry, pigeon pea dahl and tomato|56|2.3|2.2|7.3|1.1
Curry, pigeon pea dahl with tomatoes and peanuts|121|6.9|3.3|16.9|3
Curry, pigeon pea dahl, with butter|108|4.6|4.7|13.5|2.1
Curry, pigeon pea dahl, with vegetable oil|116|4.6|5.5|13.5|2.1
Curry, potato and pea|92|2.7|3.7|13|3.1
Curry, potato, Gujerati|94|1.5|5.4|11.8|1.4
Curry, potato, Punjabi|94|1.8|4|13.8|2
Curry, prawn|118|8.2|8.5|2.3|2.5
Curry, prawn and mushroom|164|5.7|14.3|2.7|1.1
Curry, red kidney and mung bean, whole|153|3.9|12.1|7.6|2.1
Curry, red kidney bean, Gujerati|107|4|6.1|9.7|2.8
Curry, red kidney bean, Punjabi|106|4.7|5.6|10.1|3.8
Curry, spinach and potato, masala|110|2.2|8.2|7.4|1.7
Curry, tinda gourd and potato|74|1.6|3.9|8.5|
Curry, vegetable, Islami|81|2.2|4.6|8.4|1.8
Curry, vegetable, Pakistani|64|2.3|2.6|9.2|2.2
Curry, vegetable, West Indian|60|2.4|4|4.1|3.1
Curry, vegetable, frozen mixed vegetables|90|2.5|6.1|7.2|
Curry, vegetable, in sweet sauce, UK type|51|1.3|2.1|7.3|1.3
Curry, vegetable, ready meal, without rice, cooked|94|2.1|6|8.4|1.8
Curry, vegetable, with rice|125|3|4.1|20.2|1.5
Curry, vegetable, with yogurt, UK type|64|2.2|4|4.7|
Custard apple/Bullock's heart|70|1.5|0.4|16.1|
Custard powder|354|0.6|0.7|92|0.1
Custard, confectioners'|153|6.6|3.8|24.8|0.3
Custard, egg|95|5.9|3.4|10.9|0
Custard, made up with semi-skimmed milk|95|4|2|16.4|0
Custard, made up with skimmed milk|81|4|0.3|16.5|0
Custard, made up with whole milk|114|4|4.2|16.3|0
Custard, ready to eat, canned and tetra-pak|98|2.7|2.9|16.3|0
Cuttlefish, raw|71|16.1|0.7|0|0
Dab, raw|74|15.7|1.2|0|0
Dahl, mixed|60|4.9|0.7|9.1|3.1
Dal Dhokari|123|5.6|3.3|19.2|
Damsons, flesh and skin, raw|38|0.5|0|9.6|1.8
Damsons, stewed with sugar|74|0.4|0|19.3|1.5
Damsons, stewed without sugar|34|0.5|0|8.7|1.6
Dates, dried, flesh and skin|235|2.4|0.6|58.7|7.5
Dates, raw, flesh and skin|124|1.5|0.1|31.3|1.8
Desserts, dairy, chocolate|214|4.3|10.7|26.7|0
Devilled kidneys|129|13.7|7.7|1.4|0.3
Dill, dried|253|19.9|4.4|42.2|13.6
Dill, fresh|25|3.7|0.8|0.9|2.5
Dips, sour-cream based, assorted flavours|360|2.9|37|4|
Dips, sour-cream based, reduced fat|180|3.9|15.2|7.3|0.1
Doner kebab in pitta bread with salad|248|14.1|16|12.5|0.9
Doner kebabs, meat only|377|23.5|31.4|0|0
Dosa, filling, vegetable|97|1.8|6.3|10.2|1.5
Doughnuts, ring, iced|413|5.8|25.7|42.3|2.7
Doughnuts, with jam|321|5.4|13.1|48.4|1.7
Dover sole, raw|89|18.1|1.8|0|0
Dressing, French|335|0.3|32.2|11.7|0.5
Dressing, French, fat free|33|0.1|0|8.7|0.5
Dressing, blue cheese|368|2|35.9|9.8|1.3
Dressing, oil and lemon|652|0.1|72.4|3.4|0.1
Dressing, thousand island|210|0.7|16.4|15.9|0.4
Dressing, yogurt|72|5.3|2.7|7.1|0.1
Dried mixed fruit|268|2.3|0.4|68.1|2.2
Drinking chocolate powder, made up with semi-skimmed milk|74|3.7|2|10.9|
Drinking chocolate powder, made up with skimmed milk|62|3.7|0.7|10.9|
Drinking chocolate powder, made up with whole milk|89|3.6|3.8|10.8|
Drinking chocolate, powder|377|6.4|5.8|79.7|
Drinking chocolate, powder, reduced fat|354|6.4|2.3|82.1|
Drumstick leaves, boiled|70|6.6|1|11.2|
Drumstick leaves, raw|72|7.4|1.5|9.2|
Drumstick pods, boiled|36|2.1|0.2|6.1|
Drumstick pods, raw|37|2.1|0.2|7.2|
Duck a l'orange, excluding fat and skin|122|11.2|6.5|4|0
Duck a l'orange, including fat and skin|236|9.8|20|3.7|0
Duck with pineapple|313|13.8|25.5|6.7|0.3
Duck, crispy, chinese style, meat and skin|331|27.9|24.2|0.3|0
Duck, meat only, raw|137|19.7|6.5|0|0
Duck, raw, meat, fat and skin|388|13.1|37.3|0|0
Duck, roasted, meat only|195|25.3|10.4|0|0
Duck, roasted, meat, fat and skin|423|20|38.1|0|0
Dumplings|211|2.7|11.7|25.4|1.2
Durian|136|2.4|1.4|28.4|
Eccles cakes|365|4.4|18.3|48.8|3.6
Eel, conger, grilled|137|21.7|5.5|0|0
Eel, conger, raw|114|18.1|4.6|0|0
Eel, yellow, raw|168|16.6|11.3|0|0
Egg fu yung|229|10.2|19.3|2.5|1.2
Egg nog|98|4|2.3|9.6|0
Eggs, chicken, scrambled, with semi-skimmed milk|237|11|21.2|0.7|0.1
Eggs, chicken, white, boiled|52|13|0|0|0
Eggs, chicken, white, dried|327|81.7|0|0|0
Eggs, chicken, white, raw|43|10.8|0|0|0
Eggs, chicken, whole, boiled|143|14.1|9.6|0|0
Eggs, chicken, whole, dried|507|48.6|34.7|0|0
Eggs, chicken, whole, fried in sunflower oil|200|14.7|15.7|0|0
Eggs, chicken, whole, fried, without fat|167|16|11.4|0|0
Eggs, chicken, whole, poached|149|13.3|10.6|0|0
Eggs, chicken, whole, raw|131|12.6|9|0|0
Eggs, chicken, whole, scrambled, without milk|152|14.6|10.4|0|0
Eggs, chicken, yolk, boiled|360|16.7|32.6|0|0
Eggs, chicken, yolk, raw|347|16.4|31.3|0|0
Eggs, duck, boiled and salted|198|14.6|15.5|0|0
Eggs, duck, whole, raw|163|14.3|11.8|0|0
Eggs, quail, whole, raw|151|12.9|11.1|0|0
Eggs, turkey, whole, raw|165|13.7|12.2|0|0
Elderberries, whole fruit|35|0.7|0.5|7.4|
Enchiladas, beef|153|9.6|8.2|11.1|0.5
Endive, raw|13|1.8|0.2|1|2
Energy drink, carbonated|42|0|0|11.1|0
Faggots in gravy, reheated|148|8.2|7.5|12.6|0.2
Fajita, chicken, meat only and restaurant|125|16.8|6.3|0.3|0.8
Falafel, fried in rapeseed oil|183|6.4|11.2|15.9|3.5
Fat spread, low fat (26-39%), not polyunsaturated, including dairy type|354|0.2|39|0.7|0
Fat spread, low fat (26-39%), not polyunsaturated, with olive oil|353|0.1|38.9|0.5|0
Fat spread, low fat (26-39%), polyunsaturated|339|0|36.9|1.8|0
Fat spread, reduced fat (41-62%), not polyunsaturated|552|0.4|60.6|1.3|0
Fat spread, reduced fat (41-62%), not polyunsaturated, with olive oil|537|0.2|59.1|1.1|0
Fat spread, reduced fat (41-62%), polyunsaturated|533|0|59.2|0|0
Fat spread, reduced fat (62-75%), not polyunsaturated|660|0.3|73.2|0|0
Fat spread, reduced fat (62-75%), polyunsaturated|620|0.4|68.5|0.6|0
Feijoa|47|0.9|0.5|10.3|
Fennel, Florence, boiled|11|0.9|0.2|1.5|2.3
Fennel, Florence, raw|12|0.9|0.2|1.8|2.4
Fenugreek leaves, raw|35|4.6|0.2|4.8|
Fig Rolls|363|4.2|10.6|66.8|3.9
Figs, dried, stewed with sugar|143|1.9|0.8|34.3|3.9
Figs, dried, stewed without sugar|126|2|0.9|29.4|4.2
Figs, ready-to-eat, semi-dried|186|3.1|1.2|43.3|10
Figs, whole fruit, dried|227|3.6|1.6|52.9|7.5
Figs, whole green fruit, raw|43|1.3|0.3|9.5|1.5
Fish balls, steamed|74|11.8|0.5|5.5|0
Fish fingers, cod, fried in rapeseed oil|240|13|12.6|19.9|1.8
Fish fingers, cod, fried in sunflower oil|240|13|12.6|19.9|1.8
Fish fingers, cod, grilled/baked|223|14.3|9.2|22|2
Fish fingers, pollock, grilled|213|13.9|9.2|20|2
Fish fingers, salmon, grilled/baked|247|17.2|11.2|20.7|2
Fish paste|170|15.3|10.5|3.7|2.6
Fishcakes, cod|235|11.3|14.7|15.2|0.7
Fishcakes, salmon|287|11.4|20.5|15.2|
Fishcakes, salmon, coated in breadcrumbs, baked|245|11.4|13.7|20.4|1.7
Fishcakes, white fish, coated in breadcrumbs, baked|206|9.3|9.4|22.6|1.7
Flan case, pastry|527|7|30.9|58.9|2.3
Flan case, sponge|293|9.6|5.6|54.4|1
Flan, cheese and mushroom|282|10.8|19.9|16|1.8
Flan, cheese and mushroom, wholemeal|272|11.3|18.1|17.1|2.7
Flan, cheese, onion and potato|355|13|26.2|18|1.8
Flan, cheese, onion and potato, wholemeal|345|13.6|24.3|19.1|2.7
Flan, lentil and tomato|169|7.4|5.7|23.6|1.8
Flan, lentil and tomato, wholemeal|165|7.7|5.8|22|2.6
Flan, pastry, with fruit|105|1.2|3.5|18.3|1.1
Flan, spinach|211|8.6|14.7|13.4|1.4
Flan, spinach, wholemeal|206|9|13.4|11.3|2.3
Flan, sponge, with fruit|101|2.3|1.2|21.5|0.9
Flan, vegetable|229|5.3|15.6|18.2|2.5
Flan, vegetable, wholemeal|191|5.4|11.9|16.7|3.1
Flapjacks|464|4.4|24|61.6|3.1
Flapjacks, chocolate covered|441|5.3|23.5|55.7|5
Flounder, raw|82|16.4|1.8|0|0
Flounder, steamed|101|20.3|2.2|0|0
Flour, chapati, brown|332|10.3|1.9|73|7.9
Flour, chapati, white|345|9.7|1.4|78.3|3.6
Flour, corn|354|0.6|0.7|92|0.1
Flour, gari (cassava flour)|361|0.7|0.2|95.1|4.6
Flour, gram|353|22.7|5.4|57|10.1
Flour, millet, foxtail|354|5.8|1.7|75.4|
Flour, rice|366|6.4|0.8|80.1|2
Flour, rye|319|7.3|1.6|73.5|14.1
Flour, soya|409|34.3|22.4|18.7|18
Flour, wheat, bread/strong, white|353|11.3|1.2|79.2|3.3
Flour, wheat, brown|339|12.2|2|72.5|7.7
Flour, wheat, brown, bread/strong|341|13.4|1.9|72|6
Flour, wheat, white, plain, soft|352|9.1|1.4|80.9|4
Flour, wheat, white, self raising|348|8.9|1.5|79.6|4
Flour, wheat, wholemeal|327|11.6|2|69.9|10.1
Flour, wheat, wholemeal, bread/strong|327|14.2|2.2|66.7|10
Flour, wheat, wholemeal, self raising|359|10.8|1.9|69.3|
Flying fish, raw|86|21|0.3|0|0
Frankfurter|287|13.6|25.4|1.1|0.1
Frankfurter with bun|264|10.7|9.8|35.6|1.8
Frankfurter with bun, ketchup, fried onions and mustard|194|6.8|7.4|26.5|2
Fromage frais, fruit, children's|99|5.8|2.9|13.2|0.2
Fromage frais, virtually fat free, fruit|50|6.8|0.2|5.6|0.7
Fromage frais, virtually fat free, natural|49|7.7|0.1|4.6|0
Fruit cocktail, canned in juice, whole contents|45|0.4|0|11.7|1
Fruit cocktail, canned in syrup, whole contents|57|0.4|0|14.8|1
Fruit fool|163|1|9.3|20.2|1.2
Fruit gums/jellies|324|6.5|0|79.5|
Fruit juice drink, carbonated, no added sugar, ready to drink|2|0|0|0.6|0
Fruit juice drink, carbonated, ready to drink|27|0|0|7.2|0
Fruit juice drink, no added sugar, ready to drink|4|0.2|0|0.9|0
Fruit juice drink/squash, diluted|7|0|0|1.8|0
Fruit juice drink/squash, no sugar added, diluted|1|0|0|0.3|0
Fruit juice drink/squash, no sugar added, undiluted|6|0.1|0|1.4|0
Fruit juice drink/squash, ready to drink|37|0.1|0|9.8|0
Fruit juice drink/squash, undiluted|34|0.1|0|8.9|0
Fruit juice, mixed|40|0.4|0|10.3|0.8
Fruit pastilles|327|2.8|0|84.2|
Fruit salad|59|0.7|0.3|14.3|1.1
Fu-fu, sweet potato|109|1.6|0.3|25.9|2.3
Fu-fu, yam|155|2.1|0.3|37.4|1.5
Fudge|435|3.4|13.1|80.8|0
Gajjeralla|272|3.6|12.3|39.3|2.1
Garam masala|379|15.6|15.1|45.2|
Garlic mushrooms, not coated|134|1.2|14.1|0.5|1.3
Garlic powder|246|18.7|1.2|42.7|9.9
Garlic, raw|98|7.9|0.6|16.3|4.1
Gateau, chocolate based, frozen|295|3.5|15.7|37.2|1
Gateau, fruit, frozen|248|3.2|12.3|33.3|0.9
Gelatine|338|84.4|0|0|0
Ghee made from vegetable oil|900|0.1|100|0|0
Ghee, butter|878|0.1|97.6|0|0
Gherkins, pickled, drained|14|0.9|0.1|2.6|1.5
Gherkins, raw|12|1|0.1|1.8|0.8
Giblets, chicken, boiled|156|22.9|7.1|0|0
Giblets, chicken, raw|142|17.1|8.2|0|0
Giblets, turkey, boiled|192|28.1|8.8|0|0
Ginger, fresh|44|1.8|0.8|8.1|2
Ginger, ground|284|7.4|3.3|60|14.1
Gingerbread|371|5.6|11.3|65.9|1.7
Glucose liquid, BP|318|0|0|84.7|0
Goose, meat, raw, fat and skin|361|16.5|32.8|0|0
Goose, meat, roasted, fat and skin|301|27.5|21.2|0|0
Gooseberries, cooking, raw|19|1.1|0.4|3|2.4
Gooseberries, cooking, stewed with sugar|54|0.7|0.3|12.9|1.9
Gooseberries, cooking, stewed without sugar|16|0.9|0.3|2.5|2
Gooseberries, dessert, raw|40|0.7|0.3|9.2|2.4
Goulash|79|6.9|3|6.5|0.8
Gourd, ash, raw|12|0.5|0.1|2.3|
Gourd, bottle, raw|13|0.4|0.1|2.7|
Gourd, kantola, raw|28|1.9|1|3|
Gourd, karela, raw|11|1.6|0.2|0.8|2.6
Gourd, ridge, raw|17|0.8|0.1|3.3|
Gourd, snake, raw|21|0.5|0.3|4.1|
Gourd, tinda, raw|21|1.4|0.2|3.6|
Grape juice, unsweetened|62|0.3|0.1|16|0
Grapefruit juice, unsweetened|33|0.4|0.1|8.3|0
Grapefruit, canned in juice, whole contents|30|0.6|0|7.3|0.4
Grapefruit, raw|34|0.9|0.5|6.9|0.9
Grapes|65|0.7|0.2|16.1|1.3
Grapes, green|62|0.7|0.2|15.2|1.2
Grapes, red|67|0.6|0.1|17|1.3
Gravy instant granules|407|4.4|16.1|65.2|1.6
Gravy instant granules, made up with water|30|0.3|1.2|4.7|0.1
Green beans, dried|246|21.6|4.4|31.9|35
Greengages, raw|41|0.8|0.1|9.7|2.1
Greengages, stewed with sugar|81|0.7|0.1|20.7|1.9
Greengages, stones, removed, stewed without sugar|36|0.7|0.1|8.7|1.9
Grenadillas, flesh and seeds|42|2.8|0.3|7.5|3.3
Grouse, meat only, roasted|128|27.6|2|0|0
Guacamole|128|1.4|12.7|2.2|2.5
Guava, raw|26|0.8|0.5|5|3.7
Gulab jamen/jambu|273|6.5|6.6|49.9|0.5
Haddock, coated in crumbs, frozen, fried in blended oil|196|14.7|10|12.6|0.6
Haddock, coated in crumbs, frozen, raw|141|13.8|5.2|10.5|0.6
Haddock, fillets, in flour, fried in sunflower oil|138|21.1|4.1|4.5|0.2
Haddock, grilled|98|23.9|0.3|0|0
Haddock, in batter, fried in blended oil|232|17.1|14|10|0.4
Haddock, in batter, fried in retail blend oil|232|17.1|14|10|0.4
Haddock, in batter, fried in sunflower oil|232|17.1|14|10|0.4
Haddock, poached|96|22.8|0.5|0|0
Haddock, raw|75|17.8|0.4|0|0
Haddock, smoked, poached|92|21.8|0.5|0|0
Haddock, smoked, raw|83|19.7|0.5|0|0
Haddock, smoked, steamed|95|22.5|0.5|0|0
Haddock, steamed|93|21.8|0.6|0|0
Haggis, boiled|310|10.7|21.7|19.2|0.2
Hake, grilled|113|22.2|2.7|0|0
Hake, raw|92|18|2.2|0|0
Halibut, grilled|121|25.3|2.2|0|0
Halibut, poached|154|24.7|5.7|1.1|0
Halibut, raw|103|21.5|1.9|0|0
Halva, carrot|354|4.8|16.6|44|4.7
Halva, semolina|342|2.2|16.7|49.1|0.5
Ham|107|18.4|3.3|1|0.1
Ham, gammon joint, boiled|204|23.3|12.3|0|0
Ham, gammon joint, raw|138|17.5|7.5|0|0
Ham, gammon rashers, grilled|199|27.5|9.9|0|0
Hare, meat only, stewed|192|29.9|8|0|0
Hazelnuts, kernel only|650|14.1|63.5|6|6.9
Heart, lamb, raw|129|17.1|6.8|0|0
Heart, lamb, roasted|226|25.3|13.9|0|0
Heart, ox, raw|104|18.2|3.5|0|0
Heart, ox, stewed|157|27.8|5.1|0|0
Heart, pig, raw|97|17.1|3.2|0|0
Heart, pig, stewed|162|25.1|6.8|0|0
Herring, grilled|181|20.1|11.2|0|0
Herring, pickled|209|16.7|11.1|10|0
Herring, raw|190|17.8|13.2|0|0
High juice drink, diluted|32|0.1|0|8.5|0
High juice drink, no added sugar, undiluted|18|0.3|0|4.6|0
High juice drink, undiluted|161|0.3|0|42.6|0
Hilsa, raw|262|21.8|19.4|0|0
Hoki, grilled|121|24.1|2.7|0|0
Hoki, raw|85|16.9|1.9|0|0
Hollandaise sauce|717|5.1|77.9|0.9|0.1
Honey|288|0.4|0|76.4|0
Honey and comb|281|0.6|4.6|74.4|0
Horlicks powder, made up with semi-skimmed milk|83|4.1|1.8|13.5|0.4
Horlicks powder, made up with skimmed milk|72|4.1|0.6|13.5|0.4
Horlicks powder, made up with whole milk|98|4.1|3.5|13.3|0.4
Horlicks, powder|379|9.4|3.1|83.7|3.4
Horseradish sauce|153|2.5|8.4|17.9|2.5
Horseradish, raw|62|4.5|0.3|11|6.2
Hot cross buns|312|7.3|5.8|58.3|1.9
Hot pot, lamb/beef with potatoes, reheated|108|7.2|4.4|10.6|1.9
Houmous|307|6.8|26.7|10.5|4.9
Ice cream bars/choc ices, chocolate coated, luxury|336|3.9|21.1|34.9|0
Ice cream bars/choc ices, non-dairy, with chocolate flavoured coating|295|3.2|21.7|23.2|0
Ice cream desserts, frozen|251|3.5|17.6|21|0
Ice cream sauce, topping, strawberry and chocolate flavours|276|0.4|0.2|72.7|
Ice cream with cone, non-dairy, vanilla|200|2.9|7.5|32|0.3
Ice cream with wafers, non-dairy, vanilla|199|2.9|7.5|31.7|0.3
Ice cream, dairy, luxury, with chocolate/caramel|262|4.2|13.9|32.2|1.3
Ice cream, dairy, vanilla, soft scoop|169|3.2|8.2|22|0.2
Ice cream, non dairy, vanilla, soft scoop|192|2.6|7.7|29.8|0.2
Ice cream, virtually fat free alternative|102|4.4|0.8|20.6|0
Iced buns|322|6|7.8|60.8|2.5
Icing, Royal|354|1.1|0|93.4|0
Icing, butter|507|0.2|29.4|63.4|0
Icing, fondant|343|1.3|0|90.1|0
Icing, glace|333|0|0|88.9|0
Instant dessert powder, made up with skimmed milk|96|3.3|3.2|14.4|
Instant dessert powder, made up with whole milk|121|3.2|6|14.3|
Instant drinks powder, chocolate, low calorie|359|16|11.1|52|
Instant drinks powder, malted, unfortified|388|5.7|6.2|82.5|2.1
Jackfish, raw|108|21.7|2.4|0|0
Jackfruit, raw|88|1.3|0.3|21.4|
Jaffa cakes|354|4.4|8.5|69.3|1.5
Jam tarts|353|3.2|13.5|58.2|1.4
Jam, fruit with edible seeds|261|0.6|0|69|
Jam, reduced sugar|123|0.5|0.1|31.9|1.7
Jam, stone fruit|261|0.4|0|69.3|1
Jambu fruit|55|0.7|0.3|12.4|
Jellabi|369|4.2|14.9|57.5|1.6
Jelly, made with skimmed milk|73|2.6|0|16.8|0
Jelly, made with water|61|1.2|0|15.1|0
Jelly, sugar free, made with water|6|1.6|0|0|0
John Dory, raw|89|19|1.4|0|0
Jujube|87|1.5|0.3|19.7|
Kalabasu, raw|68|14.7|1|0|0
Katla, raw|100|19.5|2.4|0|0
Kebabs, pork and pineapple|170|14.4|9.9|5.9|0.8
Kedgeree|167|15.9|7.7|9.1|0.2
Khadhi|63|3.4|2.8|6.6|0.5
Khatiyu|192|8.5|7|25.8|0.1
Kheema, beef|160|11.7|10.8|4.6|1.1
Kheema, lamb|178|11|13.4|4|1.5
Kheema, lamb, reduced fat|142|11.4|9.4|3.2|1.6
Khichadi, with butter ghee|169|4.8|5.2|27.3|1.4
Khichadi, with vegetable oil|169|4.8|5.2|27|1.4
Kidney, lamb, fried in corn oil|188|23.7|10.3|0|0
Kidney, lamb, raw|91|17|2.6|0|0
Kidney, ox, raw|88|17.2|2.1|0|0
Kidney, ox, stewed|138|24.5|4.4|0|0
Kidney, pig, fried|202|29.2|9.5|0|0
Kidney, pig, raw|86|15.5|2.7|0|0
Kidney, pig, stewed|153|24.4|6.1|0|0
Kippers, boil in the bag, with butter, cooked|193|18.6|13.2|0|0
Kippers, grilled|245|21.7|17.6|0|0
Kiwi fruit, raw|44|0.8|0.9|8.6|2.7
Knickerbocker glory|128|2.4|6.3|16.4|1.3
Kofta, beef|290|25.3|20.5|1.3|0.3
Kofta, lamb, coated with breadcrumbs|277|23.8|16|9.7|0.4
Kohl rabi, boiled|18|1.2|0.2|3.1|1.9
Kohl rabi, raw|23|1.6|0.2|3.7|2.2
Kulfi|457|5.7|42.4|13.8|0.5
Kumquats, whole fruit, raw|43|0.9|0.5|9.3|3.8
Lager, alcohol-free|7|0.4|0|1.5|0
Lager, extra strong|60|0.3|0|2.4|0
Lager, low alcohol|16|0.3|0|0.5|0
Lager, premium|29|0.3|0|0|0
Lager, standard|24|0.3|0|0|0
Lamb stir-fried with vegetables|244|16.4|18.4|2.3|0.6
Lamb's heart casserole|161|11.8|8.1|9.9|0.4
Lamb, New Zealand, leg, whole, chilled, roasted, lean|207|28.8|10.2|0|0
Lamb, New Zealand, leg, whole, chilled, roasted, lean and fat|230|28|13.1|0|0
Lamb, New Zealand, leg, whole, frozen, roasted, lean|206|30.6|9.3|0|0
Lamb, New Zealand, leg, whole, frozen, roasted, lean and fat|243|29|14.1|0|0
Lamb, New Zealand, loin chops, frozen, grilled, lean|249|31.4|13.7|0|0
Lamb, New Zealand, loin chops, frozen, grilled, lean and fat|364|26.9|28.5|0|0
Lamb, New Zealand, mince, frozen, stewed|243|20.9|17.7|0|0
Lamb, New Zealand, shoulder, whole, frozen, roasted, lean|251|27.6|15.6|0|0
Lamb, New Zealand, shoulder, whole, frozen, roasted, lean and fat|350|24.6|27.9|0|0
Lamb, best end neck cutlets, barbecued, lean|236|27.7|13.9|0|0
Lamb, best end neck cutlets, barbecued, lean and fat|342|24.3|27.2|0|0
Lamb, best end neck cutlets, grilled, lean|238|28.5|13.8|0|0
Lamb, best end neck cutlets, grilled, lean and fat|367|24.5|29.9|0|0
Lamb, best end neck cutlets, raw, lean and fat|316|16.3|27.9|0|0
Lamb, breast, raw, lean|179|19.6|11.2|0|0
Lamb, breast, raw, lean and fat|287|16.2|24.7|0|0
Lamb, breast, roasted, lean|273|26.7|18.5|0|0
Lamb, breast, roasted, lean and fat|359|22.4|29.9|0|0
Lamb, chump chops, fried, lean|213|28.1|11.2|0|0
Lamb, chump chops, fried, lean and fat|308|24.7|23.2|0|0
Lamb, chump chops, raw, lean and fat|242|18.3|18.8|0|0
Lamb, chump steaks, fried, lean and fat|283|24.8|20.4|0|0
Lamb, chump steaks, raw, lean and fat|222|18.6|16.4|0|0
Lamb, fat, cooked|568|15.4|56.3|0|0
Lamb, fat, raw|518|13.3|51.6|0|0
Lamb, fat, raw, extra trimmed|721|6.5|77.2|0|0
Lamb, lean only, raw|153|20.2|8|0|0
Lamb, lean only, raw, extra trimmed|148|20|7.5|0|0
Lamb, leg chops, grilled, lean and fat|221|28.3|12|0|0
Lamb, leg joint, roasted, lean|210|30.8|9.6|0|0
Lamb, leg joint, roasted, lean and fat|236|29.7|13|0|0
Lamb, leg steaks, grilled, lean|198|29.2|9|0|0
Lamb, leg steaks, grilled, lean and fat|231|28|13.2|0|0
Lamb, leg, half fillet, braised, lean|204|27.3|10.5|0|0
Lamb, leg, half fillet, braised, lean and fat|256|25.6|17.1|0|0
Lamb, leg, half knuckle, pot-roasted, lean|201|29.4|9.3|0|0
Lamb, leg, half knuckle, pot-roasted, lean and fat|237|28.1|13.8|0|0
Lamb, leg, whole, roasted well done, lean|208|31.3|9.2|0|0
Lamb, leg, whole, roasted well done, lean and fat|242|29.8|13.6|0|0
Lamb, leg, whole, roasted, lean and fat|240|28.1|14.2|0|0
Lamb, leg, whole, roasted, lean only|203|29.7|9.4|0|0
Lamb, loin chops, grilled, lean|213|29.2|10.7|0|0
Lamb, loin chops, grilled, lean and fat|305|26.5|22.1|0|0
Lamb, loin chops, microwaved, lean|242|32.4|12.5|0|0
Lamb, loin chops, microwaved, lean and fat|352|27.5|26.9|0|0
Lamb, loin chops, raw, lean and fat|277|17.6|23|0|0
Lamb, loin chops, roasted, lean|257|34.4|13.3|0|0
Lamb, loin chops, roasted, lean and fat|359|29.1|26.9|0|0
Lamb, loin joint, raw, lean and fat|307|16.9|26.6|0|0
Lamb, loin joint, roasted, lean|209|28.2|10.7|0|0
Lamb, loin joint, roasted, lean and fat|303|25.3|22.4|0|0
Lamb, mince, raw|196|19.1|13.3|0|0
Lamb, mince, stewed|208|24.4|12.3|0|0
Lamb, mince, stewed with onions|129|10.6|8.5|2.8|0.4
Lamb, neck fillet, raw, lean|203|19.4|13.9|0|0
Lamb, neck fillet, raw, lean and fat|232|18.4|17.6|0|0
Lamb, neck fillet, slices, grilled, lean|284|27.9|19.1|0|0
Lamb, neck fillet, slices, grilled, lean and fat|302|26.3|21.9|0|0
Lamb, neck fillet, strips, stir-fried  in corn oil, lean|278|24.4|20|0|0
Lamb, neck fillet, strips, stir-fried in corn oil, lean and fat|301|23.2|23.1|0|0
Lamb, rack of, lean, roasted|225|27.1|13|0|0
Lamb, rack of, raw, lean and fat|283|17.3|23.8|0|0
Lamb, rack of, roasted, lean and fat|363|23|30.1|0|0
Lamb, raw, lean and fat|187|19|12.3|0|0
Lamb, shoulder joint, roasted, lean|235|28.4|13.5|0|0
Lamb, shoulder joint, roasted, lean and fat|282|25.9|19.8|0|0
Lamb, shoulder, diced, kebabs, grilled, lean and fat|288|28.5|19.3|0|0
Lamb, shoulder, half bladeside, pot-roasted, lean|234|26.2|14.3|0|0
Lamb, shoulder, half bladeside, pot-roasted, lean and fat|324|23.5|25.6|0|0
Lamb, shoulder, half knuckle, braised, lean|212|25.1|12.4|0|0
Lamb, shoulder, half knuckle, braised, lean and fat|302|22.9|23.4|0|0
Lamb, shoulder, raw, lean and fat|235|17.6|18.3|0|0
Lamb, shoulder, whole, roasted, lean|218|27.2|12.1|0|0
Lamb, shoulder, whole, roasted, lean and fat|298|24.7|22.1|0|0
Lamb, stewing, pressure cooked, lean|248|28.7|14.8|0|0
Lamb, stewing, pressure cooked, lean and fat|291|25.7|20.9|0|0
Lamb, stewing, raw, lean and fat|203|22.5|12.6|0|0
Lamb, stewing, stewed, lean|240|26.6|14.8|0|0
Lamb, stewing, stewed, lean and fat|279|24.4|20.1|0|0
Lancashire hotpot|119|7.3|6.9|7.4|1.1
Langoustine, boiled|86|19.7|0.8|0|0
Lard|891|0|99|0|0
Lasagne|180|9.6|9.6|15.2|1
Lasagne, reheated|143|7.4|6.1|15.7|1.7
Lasagne, spinach, wholemeal|93|4.2|3.1|13|2.3
Lasagne, vegetable|117|4.8|5.3|13.4|
Lasagne, vegetable, wholemeal|106|4.8|4.6|12.4|2.1
Lasagne, with extra lean minced beef|160|10.1|7|15.2|1
Lassi, sweetened|65|2.6|0.9|12.3|0
Laverbread|52|3.2|3.7|1.6|
Leeks in cheese sauce, made with semi-skimmed milk|82|4|5.5|4.6|1.4
Leeks in cheese sauce, made with skimmed milk|79|4|5|4.6|1.4
Leeks in cheese sauce, made with whole milk|87|4|6|4.5|1.2
Leeks, boiled|16|1.2|0.2|2.5|1.9
Leeks, raw|23|1.5|0.2|4.1|2.8
Leeks, roasted in rapeseed oil|41|1.7|1.9|4.5|3.1
Lemon chicken|150|16.9|6.2|7.1|0
Lemon curd|266|0.6|4.9|58.4|0.2
Lemon juice, fresh|7|0.3|0|1.6|0.1
Lemon sole, grilled|91|21.5|0.6|0|0
Lemon sole, raw|73|16.7|0.7|0|0
Lemon sole, steamed|95|21.7|0.9|0|0
Lemonade|22|0|0|5.8|0
Lemons, peeled|14|0.8|0.3|2.2|
Lemons, whole, without pips|19|1|0.3|3.2|
Lentil and nut roast|222|10.6|12.1|18.8|3.8
Lentil and nut roast, with egg|218|10.8|12.1|17.6|3.6
Lentil and potato pie|111|5.3|2.2|18.6|2.3
Lentil and rice roast|131|5.1|1.8|25.2|1.7
Lentil and rice roast, with egg|131|5.5|2.1|24.1|1.6
Lentil cutlets, fried in vegetable oil|199|8.5|8.3|24.2|1.7
Lentil pie|175|6.9|4.3|29.1|
Lentil roast|139|7.7|3|21.9|3.4
Lentil roast, with egg|141|8.2|3.6|20.3|3.1
Lentils, green and brown, whole, dried, boiled|92|7.8|0.7|14.5|7.4
Lentils, red, split, dried, boiled|102|8.1|0.7|16.9|6.3
Lettuce, raw|11|1.2|0.1|1.4|1.5
Lime juice cordial, diluted|22|0|0|6|0
Lime juice cordial, undiluted|112|0.1|0|29.8|0
Lime juice, fresh|9|0.4|0.1|1.6|0.1
Limes|9|0.7|0.3|0.8|
Ling, raw|82|18.8|0.7|0|0
Liqueurs, cream|305|3|13|21.8|0
Liqueurs, high strength|314|0|0|24.4|0
Liqueurs, low-medium strength|262|0|0|32.8|0
Liquorice allsorts|349|3.7|5.2|76.7|2
Liver and bacon, fried|247|28.9|14.7|0|0
Liver and onions, stewed|142|14.7|6.9|5.4|1.5
Liver sausage|226|13.4|16.7|6|0.7
Liver, calf, fried in corn oil|176|22.3|9.6|0|0
Liver, calf, raw|104|18.3|3.4|0|0
Liver, chicken, fried in corn oil|169|22.1|8.9|0|0
Liver, chicken, raw|92|17.7|2.3|0|0
Liver, lamb, fried in corn oil|237|30.1|12.9|0|0
Liver, lamb, raw|137|20.3|6.2|0|0
Liver, ox, raw|155|21.1|7.8|0|0
Liver, ox, stewed|198|24.8|9.5|3.6|0
Liver, pig, raw|113|21.3|3.1|0|0
Liver, pig, stewed|189|25.6|8.1|3.6|0
Lobster, boiled|103|22.1|1.6|0|0
Loganberries, raw|17|1.1|0|3.4|2.5
Loganberries, stewed with sugar|50|0.8|0|12.5|2
Loganberries, stewed without sugar|14|0.9|0|2.9|2.1
Lollies, containing ice-cream|118|1.4|3.8|20.9|0
Lollies, with real fruit juice|73|0.1|0.3|18.6|0
Longans, canned in syrup, drained|67|0.4|0.3|17.1|
Longans, canned in syrup, whole contents|63|0.3|0.2|16.5|
Longans, dried|286|4.9|0.4|72|
Loquats, raw|28|0.7|0.2|6.3|
Lotus tubers, raw|51|2.1|0.1|11|
Lucozade|60|0|0|16|0
Luncheon meat, Chinese, steamed|288|11.9|22.3|10.5|0
Lychees, raw|58|0.9|0.1|14.3|0.7
Macadamia nuts, salted|748|7.9|77.6|4.8|5.3
Macaroni cheese|183|7.8|8.6|19.8|1.1
Macaroon|442|9.9|17.8|64|2.4
Mackerel, grilled|283|20.3|22.4|0|0
Mackerel, raw|233|18|17.9|0|0
Mackerel, smoked|301|21.1|24.1|0|0
Maltesers and similar products|476|7.6|23.3|63|1.7
Mammie apple|60|0.5|0.4|14.4|
Mandarin oranges, canned in juice, whole contents|32|0.7|0|7.7|0.3
Mango, unripe, green flesh, raw|46|0.5|0.2|11.2|2.9
Mangoes, ripe, raw|48|0.7|0.6|10.7|1.1
Mangosteen|73|0.6|0.5|16.4|
Marjoram, dried|271|12.7|7|42.5|
Marmalade|261|0.1|0|69.5|0.5
Marrow, boiled|9|0.4|0.2|1.6|0.6
Marrow, parwal, raw|14|1.6|0|2.1|
Marrow, raw|12|0.5|0.2|2.2|0.5
Mars bar and own brand equivalents|404|4.1|15.3|66.6|1.5
Marshmallows|327|3.9|0|83.1|0
Marzipan|460|10.4|25.7|50.1|3.3
Marzipan, white and yellow|389|5.3|12.7|67.6|2.4
Matoki, boiled|91|1.3|0.2|22.3|1.5
Matoki, raw|90|1.2|0.2|22.3|1.5
Mayonnaise|786|1.7|84.2|0.1|0
Mayonnaise, reduced fat|288|1|28.1|8.2|0
Mayonnaise, standard|686|1.1|74.8|2.4|0
Mchicha|73|3.6|4.7|4|3.3
Meat loaf|213|16.6|10.9|12.7|0.4
Meat samosas|272|11.4|17.3|18.9|2.4
Meat spread|192|15.7|13.4|2.3|2.2
Meatballs, pork and beef, in tomato sauce|123|10|7.2|4.6|0.9
Medlars|42|0.5|0|10.6|
Melon|24|0.5|0.1|5.5|1.3
Melon seeds|583|28.5|47.7|9.9|
Melon, Canteloupe-type|19|0.6|0.1|4.2|1.8
Melon, Galia|24|0.5|0.1|5.6|0.4
Melon, watermelon|31|0.5|0.3|7.1|0.1
Melon, yellow flesh|29|0.5|0.1|6.8|0.7
Meringue|385|6.3|0|96|0
Meringue, with cream|331|2.9|24.2|27.2|0
Methi aloo|142|2.7|10.4|10.1|2.9
Milk bread|289|8.8|7|50.8|2
Milk drink, fermented, with probiotics|70|3|1.2|12.7|0.1
Milk shake, powder|388|1.3|1.6|98.3|0
Milk shake, powder, made up with semi-skimmed milk|70|3.3|1.7|11.2|0
Milk shake, powder, made up with skimmed milk|59|3.3|0.3|11.3|0
Milk shake, powder, made up with whole milk|86|3.3|3.5|11.1|0
Milk, 1% fat, pasteurised|41|3.5|1|4.8|0
Milk, Channel Islands, whole, pasteurised|72|3.5|4.7|4.3|0
Milk, Channel islands, whole, summer|73|3.9|4.7|4.1|0
Milk, Channel islands, whole, winter|72|3.2|4.7|4.4|0
Milk, condensed, whole, sweetened|310|7.4|8|55.5|0
Milk, evaporated, light|107|7.8|4.1|10.3|0
Milk, evaporated, whole|166|8.4|9.4|12.7|0
Milk, flavoured, pasteurised, chocolate|72|3.6|1.5|11.7|0
Milk, flavoured, pasteurised, strawberry, banana|64|3.6|1.5|9.6|0
Milk, goats, pasteurised|62|3.1|3.7|4.4|0
Milk, semi-skimmed, UHT|46|3.3|1.6|4.9|0
Milk, semi-skimmed, pasteurised|46|3.5|1.7|4.7|0
Milk, semi-skimmed, pasteurised, summer and autumn|46|3.5|1.7|4.5|0
Milk, semi-skimmed, pasteurised, winter and spring|47|3.4|1.7|4.9|0
Milk, sheeps, raw|93|5.4|5.8|5.1|0
Milk, skimmed, UHT|33|3.4|0.1|4.9|0
Milk, skimmed, dried|348|36.1|0.6|52.9|0
Milk, skimmed, pasteurised|34|3.5|0.3|4.8|0
Milk, skimmed, pasteurised, summer|32|3.5|0.2|4.4|0
Milk, skimmed, pasteurised, winter|32|3.5|0.2|4.2|0
Milk, soya, non-dairy alternative to milk, sweetened|43|3.1|2.4|2.5|0.5
Milk, soya, non-dairy alternative to milk, unsweetened|26|2.4|1.6|0.5|0.5
Milk, whole, UHT|66|3.2|3.9|4.8|0
Milk, whole, pasteurised|63|3.4|3.6|4.6|0
Milk, whole, pasteurised, summer and autumn|61|3.4|3.6|4.1|0
Milk, whole, pasteurised, winter and spring|64|3.3|3.6|5|0
Milkshake, thick|88|3.7|1.8|15.3|0
Milky Way and own brand equivalents|444|3.8|15.7|76.6|1
Mince pies|377|3.8|14.9|60.7|2.6
Mince pies, individual|436|4.2|23.5|55.5|1.8
Mincemeat|274|0.6|4.3|62.1|1.3
Mincemeat, vegetarian|306|1.7|9.5|43.8|1.4
Minibreads, toasted|423|10.5|13.6|68.9|4.2
Mint sauce|101|1.6|0|21.5|
Mint, dried|279|24.8|4.6|34.6|
Mint, fresh|43|3.8|0.7|5.3|
Mixed herbs, dried|261|12.1|8.5|36.3|
Molasses|266|0|0.1|68.8|0
Monkfish, grilled|96|22.7|0.6|0|0
Monkfish, raw|66|15.7|0.4|0|0
Mooli paratha|171|5.9|2.3|33.8|4.8
Moussaka|128|8.5|8|4.5|1
Moussaka, reheated|140|8.3|8.3|8.6|1.9
Moussaka, vegetable|133|4.4|8.6|8.7|1.2
Mousse, chocolate, low fat|123|5.5|3.7|18|
Mousse, fruit|143|4.5|6.4|18|
Muesli, Swiss style, no added sugar or salt, unfortified|357|9.8|5.9|70.7|8.5
Muesli, Swiss style, unfortified|366|9.2|6.3|72.6|8.8
Muffins, American style, chocolate chip|384|6.3|17.5|53.6|1.3
Muffins, American, chocolate|436|5.5|25.4|49.5|1
Muffins, American, not chocolate|375|5|19.5|47.8|1.8
Muffins, English style, white|223|10|1.9|44.2|2.6
Muffins, English style, white, toasted|261|11.3|2.7|51|3
Muffins, bran|263|8.2|7|44.5|9.2
Mulberries, whole fruit, raw|36|1.3|0|8.1|
Mulberries, whole fruit, stewed with sugar|65|1|0|16.2|
Mulberries, whole fruit, stewed without sugar|30|1.1|0|6.9|
Mullet, Grey, grilled|150|25.7|5.2|0|0
Mullet, Grey, raw|115|19.8|4|0|0
Mullet, Red, grilled|121|20.4|4.4|0|0
Mullet, Red, raw|109|18.7|3.8|0|0
Mushroom, dried|159|21.8|6|4.8|13.3
Mushrooms, Jew's ear, tender, dried, soaked, raw|29|0.7|0.7|5.7|
Mushrooms, Jew's ear, tough, dried, soaked, raw|76|1.1|0.2|15.1|
Mushrooms, oyster, raw|8|1.6|0.2|0|
Mushrooms, shiitake, cooked|55|1.6|0.2|12.3|
Mushrooms, white, fried in corn oil|106|1.4|11|0.4|1
Mushrooms, white, fried in rapeseed oil|106|1.4|11|0.4|1
Mushrooms, white, fried in salted butter|106|1.4|11|0.4|1
Mushrooms, white, raw|7|1|0.2|0.3|0.7
Mushrooms, white, stewed|9|1.4|0.3|0.1|2.6
Mussels in white wine sauce, cooked|82|9.7|3.2|3.7|0
Mussels, purchased cooked|104|17.7|2.2|3.5|0
Mussels, raw|74|12.1|1.8|2.5|0
Mustard and cress, raw|13|1.6|0.6|0.4|1.1
Mustard leaves, boiled|17|2|0.2|1.9|
Mustard leaves, raw|27|2.5|0.3|3.6|
Mustard powder|452|28.9|28.7|20.7|
Mustard, powder, made up|226|14.5|14.4|10.4|
Mustard, smooth|139|7.1|8.2|9.7|
Mustard, wholegrain|140|8.2|10.2|4.2|4.9
Nectarines, flesh and skin, raw|43|1|0.3|9.8|1.3
Noodles, egg, fine, dried, boiled|129|4.7|0.8|27.5|2.3
Noodles, egg, fried with spring onions|244|5|12.2|30.5|2
Noodles, egg, medium, dried, boiled|166|5.8|1|35.7|3
Noodles, egg, thick, dried, boiled|143|5|0.9|30.7|2.6
Noodles, rice, fine, dried, boiled|89|1.9|0.2|21.3|1.1
Nougat|413|5.2|10.2|80|1.1
Nut and rice roast, mixed nuts|346|12|22.6|25.2|3.7
Nut and rice roast, mixed nuts with egg|333|12.1|21.9|23.5|3.5
Nut and seed roast, mixed nuts and sunflower seeds|349|12.9|24.9|19.6|4.2
Nut and seed roast, mixed nuts and sunflower seeds with egg|335|13|23.9|18.1|3.9
Nut and vegetable roast, mixed nuts|314|11.1|21.9|19.6|3.9
Nut and vegetable roast, mixed nuts with egg|304|11.3|21.2|18.3|3.6
Nut croquettes, fried in sunflower oil|351|9.3|26.2|21.6|3.4
Nut croquettes, fried in vegetable oil|351|9.3|26.2|21.6|3.4
Nut cutlets, fried in sunflower oil|289|4.8|22.3|18.7|1.7
Nut cutlets, fried in vegetable oil|289|4.8|22.3|18.7|1.7
Nut cutlets, grilled|212|5.1|13|19.9|1.8
Nut roast|335|13.2|23.5|18.8|4
Nut roast, mixed nuts with egg|338|13.3|24.7|16.9|3.9
Nut, mushroom and rice roast|260|7.8|15.3|24.3|2.7
Nuts, mixed|581|23.8|49.1|11.6|6.2
Oatcakes|411|9.5|15.9|61.4|6.8
Oatcakes, plain|453|9.3|20|62.8|9.4
Octopus, raw|83|17.9|1.3|0|0
Oil, coconut|899|0|99.9|0|0
Oil, cod liver|899|0|99.9|0|0
Oil, corn|899|0|99.9|0|0
Oil, cottonseed|891|0|99|0|0
Oil, evening primrose|899|0|99.9|0|0
Oil, grapeseed|899|0|99.9|0|0
Oil, hazelnut|899|0|99.9|0|0
Oil, olive|899|0|99.9|0|0
Oil, palm|899|0|99.9|0|0
Oil, peanut (groundnut)|899|0|99.9|0|0
Oil, rapeseed|899|0|99.9|0|0
Oil, safflower|899|0|99.9|0|0
Oil, sesame|898|0.2|99.7|0|0
Oil, soya|899|0|99.9|0|0
Oil, sunflower|899|0|99.9|0|0
Oil, vegetable|899|0|99.9|0|0
Oil, walnut|899|0|99.9|0|0
Oil, wheatgerm|899|0|99.9|0|0
Okra with tomatoes and onion, Greek|180|2.8|16.7|5|4.1
Okra with tomatoes and onion, West Indian|98|3|7.7|4.7|4.2
Okra, boiled|16|1.8|0.2|1.9|3.1
Okra, raw|31|2.8|1|3|4
Okra, stir-fried in corn oil|269|4.3|26.1|4.4|6.3
Olives, green, in brine, drained, flesh and skin|103|0.9|11|0|2.9
Omelette, Spanish|112|5.6|7.6|5.9|1.3
Omelette, cheese|268|15.9|22.7|0|0
Omelette, curried|370|8.4|36|3.5|1.6
Omelette, plain|191|10.9|16.4|0|0
Onion sauce, made with semi-skimmed milk|88|3|4.7|9|1
Onion sauce, made with skimmed milk|80|3.1|3.8|9|1
Onion sauce, made with whole milk|91|3.3|5.5|7.8|0.7
Onions, baked|43|1.2|0.2|9.9|2.7
Onions, boiled|25|0.7|0.3|5.4|2.3
Onions, fried in butter|95|1.2|5.3|11.2|3
Onions, fried in corn oil|95|1.2|5.3|11.2|3
Onions, fried in lard|95|1.2|5.3|11.2|3
Onions, fried in rapeseed oil|95|1.2|5.3|11.2|3
Onions, fried in sunflower oil|95|1.2|5.3|11.2|3
Onions, pickled, drained|24|0.9|0.2|4.9|1.6
Onions, raw|35|1|0.1|8|2.2
Orange juice, ambient, UHT|34|0.6|0|8.5|0
Orange juice, chilled|36|0.9|0|8.6|0
Orange juice, freshly squeezed|33|0.6|0|8.1|0.1
Orange roughy, raw|126|14.7|7|0|0
Oranges|36|0.8|0.2|8.2|1.2
Ortaniques|49|1|0.2|11.7|1.7
Ovaltine powder, made up with semi-skimmed milk|81|3.9|1.7|13.4|0.5
Ovaltine powder, made up with skimmed milk|70|3.9|0.4|13.5|0.5
Ovaltine powder, made up with whole milk|96|3.8|3.4|13.3|0.5
Ovaltine, powder|358|7.3|1.9|83.1|4.3
Oxtail, meat only, stewed with added salt|243|30.5|13.4|0|0
Oxtail, raw|171|20|10.1|0|0
Oysters, raw|65|10.8|1.3|2.7|0
Pak choi, steamed|14|1.5|0.1|1.9|2
Pakora, vegetable and restaurant|293|8.4|22|16.5|3.3
Pakora/bhajia, aubergine, fried in vegetable oil|294|7.9|22.5|17.2|4.8
Pakora/bhajia, cauliflower, fried in vegetable oil|320|9.2|23.9|18.2|4.7
Pakora/bhajia, onion, fried in vegetable oil|270|11.2|14.7|24.6|5.7
Pakora/bhajia, potato and cauliflower, fried in vegetable oil|325|8.6|22.3|23.9|4
Pakora/bhajia, potato, carrot and pea, fried in vegetable oil|355|12.5|22.7|28.9|6.1
Pakora/bhajia, potato, fried in vegetable oil|315|9.2|19.6|28.4|5
Pakora/bhajia, spinach, fried in vegetable oil|360|14.6|22.2|30|7
Pakora/bhajia, vegetable|238|6.4|14.7|21.4|3.6
Pakoras|173|8.1|8.1|19.7|4.5
Pancakes (served with crispy duck), pancakes only|305|7.8|7.9|53.3|
Pancakes, savoury, made with semi-skimmed milk|203|6.9|8.4|26.6|1.1
Pancakes, savoury, made with skimmed milk|193|6.9|7.3|26.7|1.1
Pancakes, savoury, wholemeal, made with whole milk|209|7.6|10.1|23.4|2.9
Pancakes, stuffed with vegetables|113|4.1|4.2|15.8|1.2
Pancakes, stuffed with vegetables, wholemeal|115|4.4|5|14.2|2.1
Pancakes, sweet, made with semi skimmed milk|234|6.3|7.4|37.9|1
Pancakes, sweet, made with skimmed milk|234|6.3|7.4|37.9|1
Pancakes, sweet, made with whole milk|254|6.3|9.7|37.8|1
Pangasius, baked|109|21.8|2.3|0|0
Pangasius, poached|102|20.5|2.2|0|0
Pangasius, raw|74|14.9|1.6|0|0
Papadums|501|11.5|38.8|28.3|6.3
Papaya, raw|44|0.7|0.6|9.5|1.8
Papaya, unripe, green flesh, raw|27|0.9|0.1|5.5|1.5
Paratha|333|7.8|14.4|45.8|4.9
Parrot fish, raw|83|19.9|0.4|0|0
Parsley, dried|181|15.8|7|14.5|26.9
Parsley, fresh|34|3|1.3|2.7|5
Parsnip, boiled|66|1.2|0.7|14.7|2.6
Parsnip, raw|64|1.8|1.1|12.5|4.7
Parsnip, roasted in rapeseed oil|158|2.4|4.5|28.8|5.1
Partridge, meat only, roasted|212|36.7|7.2|0|0
Passion fruit juice|47|0.8|0.1|10.7|0
Passion fruit, flesh and pips|36|2.6|0.4|5.8|3.3
Pasta with ham and mushroom sauce|132|5.7|5.3|16.2|1.2
Pasta with meat and tomato sauce|140|6.6|4.1|20.4|2.1
Pasta, egg, fresh, filled with cheese and tomato, boiled|193|8.7|5.9|28.1|2.3
Pasta, egg, fresh, filled with cheese only, boiled|216|10.5|6.7|30.2|2.2
Pasta, egg, fresh, filled with green vegetables/herbs and cheese, boiled|195|8.7|5.8|28.7|1.6
Pasta, egg, fresh, filled with meat, boiled|200|10.1|4.7|31.3|1.9
Pasta, egg, fresh, filled with mushrooms, boiled|173|8.1|4.3|27.1|1.9
Pasta, egg, fresh, raw|282|10.6|2.9|57|3.3
Pasta, egg, white, tagliatelle, fresh, boiled|152|5.8|1.6|30.6|2
Pasta, plain, fresh, boiled|159|6.6|1.5|31.8|1.9
Pasta, ravioli, meat filling, canned in tomato sauce|77|2.3|1.4|14.8|1.1
Pasta, spaghetti, canned, in tomato sauce|72|2.1|0.3|16.2|0.9
Pasta, white,  twists, fusilli, dried, boiled|146|4.8|0.4|32.9|2.6
Pasta, white, dried, boiled|169|5.5|0.8|37.2|2.5
Pasta, white, spaghetti, dried, boiled|141|4.4|0.6|31.5|1.7
Pasta, white, twists, fusilli, dried, boiled in salted water|150|5|0.7|32.9|2.6
Pasta, wholewheat, spaghetti, dried, boiled|134|5.2|1.1|27.5|4.2
Pastichio|150|7|6.3|17.2|1.6
Pastries, Asian|538|6.3|39.1|43|
Pastries, Danish|446|4.9|29.2|43.6|2.1
Pastries, Greek, baklava|456|6.7|25.1|54.1|2
Pastries, chocolate eclairs, cream filled|387|6.1|28.5|28.2|1.4
Pastries, chocolate eclairs, fresh|381|4.1|24.7|38|0.7
Pastries, cream filled|415|3.3|27.4|41.4|2.9
Pastry, cheese, shortcrust|491|13.2|32.4|39.2|1.9
Pastry, choux, cooked|313|8.4|18.1|31.1|1.5
Pastry, choux, uncooked|203|5.5|11.8|20.2|1
Pastry, filo, cooked|363|10|3.8|77.1|4.5
Pastry, filo, uncooked|278|7.6|2.9|58.9|3.4
Pastry, flaky, cooked|540|5.7|37.4|48.3|2.4
Pastry, flaky, uncooked|409|4.3|28.3|36.6|1.8
Pastry, flaky/puff, cooked|486|6.7|33.2|42.8|3.5
Pastry, flaky/puff, uncooked|384|5.3|26.2|33.7|2.8
Pastry, shortcrust, cooked|509|6.6|29.9|57.1|2.8
Pastry, shortcrust, uncooked|453|5.7|31.4|39.4|3.4
Pastry, wholemeal, cooked|487|8.3|30|48.9|7.1
Pastry, wholemeal, uncooked|421|7.2|25.9|42.3|6.1
Pasty, vegetable|301|4.2|19.1|30|2.8
Pasty, vegetable, wholemeal|272|4.9|15.2|30.7|4
Pate, liver|349|12.6|32.7|1.2|0.6
Pate, meat, reduced fat|191|18|12|3|0.8
Pate, tuna|312|16.2|26.8|1.5|0.7
Patra leaves, raw|39|4|1.5|2.6|
Pavlova, toffee/chocolate, no fruit|370|3.8|19.7|47.4|1.1
Pavlova, with fruit and cream|244|2.7|8.3|42.2|1.9
Peach melba|170|1.7|10.5|18.1|0.4
Peaches, canned in juice, whole contents|39|0.6|0|9.7|0.8
Peaches, canned in syrup, whole contents|55|0.5|0|14|0.9
Peaches, raw, flesh and skin|33|1|0.1|7.6|1.5
Peanut brittle|483|8.6|19|73.8|2
Peanut butter, smooth|607|22.8|51.8|13.1|6.6
Peanuts and raisins|436|15.4|25.9|37.5|4.4
Peanuts, dry roasted|590|25.7|49.8|10.3|7.6
Peanuts, kernel only, plain, unsalted|564|25.8|46|12.5|6.2
Peanuts, raisins and chocolate chips|445|12.4|25.4|44.4|3.4
Peanuts, roasted and salted|602|24.7|53|7.1|8
Pears, Nashi, flesh and skin, raw|29|0.3|0.1|7.1|1.5
Pears, canned in juice, whole contents|33|0.3|0|8.5|1.4
Pears, dried|207|1.6|0.5|52.4|8.3
Pears, raw|44|0.3|0.1|11.3|2.7
Pears, raw, flesh and skin|43|0.3|0.1|10.9|2.7
Pears, stewed with sugar|72|0.2|0.1|18.8|2.1
Pears, stewed without sugar|38|0.3|0.1|9.8|2.3
Peas, boiled|79|6.7|1.6|10|5.6
Peas, canned in water, re-heated, drained|59|5.3|0.9|8|5.3
Peas, dried, boiled|109|6.9|0.8|19.9|5.5
Peas, frozen, boiled|70|5.5|0.7|11.2|5.5
Peas, frozen, microwaved|71|5.7|0.9|10.8|5.6
Peas, frozen, raw|68|5.3|0.7|10.7|5.3
Peas, mange-tout, boiled|32|3.3|0.4|4.2|1.6
Peas, mange-tout, raw|32|3.6|0.2|4.2|2.3
Peas, mange-tout, stir-fried in rapeseed oil|69|2.8|4.9|3.6|1.4
Peas, marrowfat, canned, re-heated, drained|87|6.9|0.8|13.8|5
Peas, mushy, canned, re-heated|81|5.8|0.7|13.8|3.1
Peas, raw|83|6.9|1.5|11.3|5.3
Peas, split, dried, boiled|126|8.3|0.9|22.7|2.7
Peas, sugar-snap, boiled|33|3.1|0.3|4.7|1.3
Peas, sugar-snap, raw|34|3.4|0.2|5|1.5
Pecan nuts, kernel only|689|9.2|70.1|5.8|4.7
Peel, mixed|287|0.3|0.9|74.1|4.5
Pepper, capsicum, red, boiled|17|0.8|0.1|3.4|2.4
Pepper, capsicum, red, raw|21|0.8|0.2|4.3|2.2
Pepper, capsicum, yellow, boiled|26|0.9|0.3|5.3|2.4
Pepper, capsicum, yellow, raw|23|0.8|0.2|4.6|2.2
Pepper, cayenne, ground|318|12|17.3|31.7|
Peppermint creams|366|0.7|0|96.9|0
Peppermints|393|0.5|0.7|100|0
Peppers, capsicum, chilli, green, raw|20|2.9|0.6|0.7|
Peppers, capsicum, chilli, red, raw|26|1.8|0.3|4.2|
Peppers, capsicum, green, boiled|18|1|0.5|2.6|1.8
Peppers, capsicum, green, raw|15|0.8|0.3|2.6|1.6
Peppers, green, stuffed with rice|77|1.7|1.9|14.4|1.3
Peppers, green, stuffed with vegetables, cheese topping|80|2.6|5.6|5.2|
Peppers, stuffed with beef, rice and vegetables|99|6.2|4.3|9.2|1
Pesto sauce|501|19|46.2|2.4|
Pesto, green|420|5.6|42.5|3.9|1.1
Pesto, red|317|5|30.6|5.9|3.3
Pheasant, meat only, roasted|220|27.9|12|0|0
Physalis, fruit only|53|1.8|0.2|11.1|
Piccalilli|84|1|0.5|17.6|1
Pickle, sweet|111|0.6|0.1|28|1.2
Pie, Cottage|126|6.3|6.3|10.4|1.3
Pie, Cottage/Shepherd's, reheated|111|4.5|5.4|11.9|1.2
Pie, Quorn and vegetable|174|7.6|10.4|13.2|3.4
Pie, apple, one crust|198|1.8|9.2|29|2.1
Pie, apple, pastry top and bottom|268|2.9|15.2|32.1|2.4
Pie, apple, pastry, double crust|245|3.8|12.9|30.3|2.6
Pie, apple, pastry, double crust, deep filled|256|3.3|10.9|38.5|
Pie, apple, wholemeal, one crust|190|2.3|7.7|29.9|2.8
Pie, apple, wholemeal, pastry top and bottom|254|3.6|12.7|33.6|3.7
Pie, banoffee|319|3.8|20|32.9|1.8
Pie, beef, puff or shortcrust pastry, family size|220|8.9|13|18.1|2
Pie, beef, puff or shortcrust pastry, individual|292|9.2|17.7|25.5|2.1
Pie, cheese and potato|132|5|7.2|12.6|1.1
Pie, chicken and mushroom, single crust|202|13.6|10.4|14.3|1
Pie, chicken, individual, baked|288|9|17.7|24.6|1.7
Pie, fish, white fish|101|8.6|2.1|12.7|1
Pie, fish, white fish, baked|124|6.6|4.8|14.4|2.1
Pie, fruit, individual|361|3.1|13.7|60|4.3
Pie, fruit, one crust|190|2.1|9.1|26.7|1.7
Pie, fruit, pastry top and bottom|262|3.1|15.1|30.4|1.7
Pie, fruit, pastry top and bottom, blackcurrant|264|3.2|15.1|31|2.6
Pie, fruit, wholemeal, one crust|182|2.5|7.6|27.6|2.7
Pie, fruit, wholemeal, pastry top and bottom|253|4|13.9|30|3.4
Pie, fruit, wholemeal, pastry top and bottom, blackcurrant|250|3.9|12.5|32.5|4.3
Pie, fruit, wholemeal, with pie filling|261|4|13.6|32.7|3.2
Pie, fruit, with pie filling|277|3.2|16.4|31.1|1.8
Pie, game|381|12.2|22.5|34.7|1.3
Pie, lemon meringue|251|2.9|8.5|43.5|0.7
Pie, lentil and cheese|182|11|9.3|14.5|2.3
Pie, spinach|177|6.2|13.3|8.6|2
Pie, steak and kidney, double crust|305|14.6|18.1|22.2|1.8
Pie, steak and kidney, single crust|243|17|13.1|15.3|1.2
Pie, turkey, single crust|205|13.8|10.4|14.9|1.5
Pie, vegetable|160|2.9|9.4|17.1|1.5
Pie, vegetable, wholemeal|151|3.4|7.8|18|2.5
Pigeon, meat only, roasted|187|29|7.9|0|0
Pilaf, rice with spinach|104|3.7|1.9|17.8|1.7
Pilaf, rice with tomato|147|2.9|2.6|27.9|0.7
Pilau, egg and potato|124|4.4|2.5|22.4|1
Pilau, egg and potato, brown rice|117|4.7|2.8|19.5|1.4
Pilau, mushroom|138|2.5|3.5|23.9|0.7
Pilau, prawn|149|5.2|3.2|24.8|0.6
Pilau, vegetable|112|3.3|1.5|22.6|2.2
Pine nuts, kernel only|688|14|68.6|4|1.9
Pineapple juice, unsweetened|41|0.3|0.1|10.5|0
Pineapple, canned in juice, whole contents|47|0.3|0|12.2|0.5
Pineapple, canned in syrup, whole contents|64|0.5|0|16.5|0.7
Pineapple, dried|303|3.3|0.7|75.7|8
Pineapple, raw|45|0.5|0.1|11.4|1.2
Pinni|527|5.4|31.4|59.5|2.5
Pistachio nuts, kernel only, roasted and salted|601|17.9|55.4|8.2|7.4
Pizza base, raw|290|7.8|4.8|57.5|2.5
Pizza, cheese and tomato|272|12.2|9.8|36.1|2.9
Pizza, chicken topped|246|13.4|8.3|31.3|2.7
Pizza, fish topped|226|13.3|7.5|28|
Pizza, ham and pineapple|260|13.5|8.6|34.4|2.5
Pizza, meat topped and takeaway|255|13.2|10.3|29.1|2
Pizza, tomato|193|3.3|10.6|22.6|1.4
Pizza, vegetarian and takeaway|216|10.8|6.9|29.6|3.1
Plaice, baked|99|21.3|1.6|0|0
Plaice, in batter, fried in blended oil|257|15.2|16.8|12|0.5
Plaice, in batter, fried in retail blend oil|257|15.2|16.8|12|0.5
Plaice, in batter, fried in sunflower oil|257|15.2|16.8|12|0.5
Plaice, in breadcrumbs, baked|243|14.4|11.6|21.5|1.5
Plaice, raw|76|16.4|1.2|0|0
Plaice, steamed|91|19.5|1.4|0|0
Plantain, boiled|112|0.8|0.2|28.5|1.2
Plantain, green flesh, raw|117|1.1|0.3|29.4|1.3
Plantain, ripe, fried in rapeseed oil|267|1.5|9.2|47.5|2.3
Plums, Victoria, flesh and skin, raw|39|0.6|0.1|9.6|1.8
Plums, Victoria, stewed without sugar|34|0.5|0.1|8.3|1.6
Plums, dessert, flesh and skin, raw|41|0.6|0.3|9.7|1.3
Plums, flesh and skin, stewed without sugar|30|0.5|0.1|7.3|1.3
Plums, stewed with sugar, flesh and skin|70|0.5|0.1|17.9|1.3
Plums, yellow, flesh and skin, raw|25|0.5|0.1|5.9|1
Polenta, hydrated, raw|68|1.9|0.4|15.2|1.7
Pollock, Alaskan, baked|124|28.2|1.2|0|0
Pollock, Alaskan, raw|72|16.4|0.7|0|0
Pollock, Alaskan, steamed|120|27.4|1.2|0|0
Pomegranate juice drink|44|0.2|0|11.6|0
Pomegranate, flesh and pips|51|1.3|0.2|11.8|3.4
Pomelo|30|0.6|0.2|6.8|
Pomfret, black, raw|99|18.8|2.6|0|0
Pomfret, white, raw|92|18.3|2.1|0|0
Popcorn, candied|469|6.9|23.8|60.7|9.5
Popcorn, salted|470|9|23.5|59.3|9.3
Pork chops in mustard and cream|263|15.5|19.4|1|0.2
Pork pie, individual|370|9.9|26|25.7|2.9
Pork scratchings|606|47.9|46|0.2|0.3
Pork, belly joint, roasted, lean and fat|293|25.1|21.4|0|0
Pork, belly joint/slices, grilled, lean and fat|320|27.4|23.4|0|0
Pork, belly joint/slices, raw, lean and fat|258|19.1|20.2|0|0
Pork, crackling, cooked|550|36.2|45|0|0
Pork, diced, casseroled, lean|195|36.8|5.3|0|0
Pork, diced, casseroled, lean and fat|203|36.3|6.4|0|0
Pork, diced, kebabs, grilled, lean|200|37.9|5.4|0|0
Pork, diced, kebabs, grilled, lean and fat|208|37.4|6.5|0|0
Pork, diced, raw, lean|122|23.1|3.3|0|0
Pork, diced, raw, lean and fat|132|22.8|4.5|0|0
Pork, fat, cooked|515|14.2|50.9|0|0
Pork, fat, raw|548|10.1|56.4|0|0
Pork, fillet medallions, grilled lean|152|36.3|0.8|0|0
Pork, fillet medallions, grilled, lean and fat|161|35.9|1.9|0|0
Pork, fillet medallions, raw, lean|96|22.8|0.5|0|0
Pork, fillet medallions, raw, lean and fat|106|22.6|1.8|0|0
Pork, fillet strips, stir-fried in rapeseed oil, lean|168|35.8|2.7|0|0
Pork, hand, shoulder joint, raw, lean|121|20.8|4.2|0|0
Pork, hand, shoulder joint, raw, lean and fat|218|18.1|16.2|0|0
Pork, hand, shoulder joint, roasted, lean|202|30.8|8.8|0|0
Pork, hand, shoulder joint, roasted, lean and fat|259|27.5|16.5|0|0
Pork, lean, raw|116|22.2|3.1|0|0
Pork, leg joint, raw, lean|122|23.1|3.3|0|0
Pork, leg joint, raw, lean and fat|215|19.9|15|0|0
Pork, leg joint, raw, lean and fat, trimmed|142|22.4|5.8|0|0
Pork, leg joint, roasted, lean|186|33.3|5.9|0|0
Pork, leg joint, roasted, lean and fat|261|29.6|15.9|0|0
Pork, leg joint, roasted, lean and fat, trimmed|203|32.5|8.1|0|0
Pork, loin chops, grilled, lean|194|35.1|5.9|0|0
Pork, loin chops, grilled, lean and fat|237|33.3|11.5|0|0
Pork, loin chops, raw, lean and fat|191|21.3|11.7|0|0
Pork, loin chops, roasted, lean|196|39.6|4.2|0|0
Pork, loin chops, roasted, lean and fat|247|36.2|11.4|0|0
Pork, loin medallions, raw, lean|116|24.8|1.9|0|0
Pork, loin medallions, raw, lean and fat|141|23|5.4|0|0
Pork, loin medallions, raw, lean and fat, trimmed|122|23.4|3.1|0|0
Pork, loin steaks, fried in rapeseed oil, lean|178|33.9|4.7|0|0
Pork, loin steaks, fried in rapeseed oil, lean and fat|235|31.7|12|0|0
Pork, loin steaks, grilled, lean|194|35.1|5.9|0|0
Pork, loin steaks, grilled, lean and fat|247|32.7|12.9|0|0
Pork, loin steaks, grilled, lean and fat, trimmed|210|34.4|8|0|0
Pork, loin steaks, raw, lean|110|23.2|1.9|0|0
Pork, loin steaks, raw, lean and fat|187|21.4|11.2|0|0
Pork, loin steaks, raw, lean and fat, trimmed|140|22.5|5.5|0|0
Pork, loin steaks, stewed, lean|157|33.2|2.7|0|0
Pork, loin steaks, stewed, lean and fat|212|31.3|9.7|0|0
Pork, mince, raw|164|19.2|9.7|0|0
Pork, mince, stewed|191|24.4|10.4|0|0
Pork, shoulder chops (collar), braised, lean|213|30.5|10.1|0|0
Pork, shoulder chops (collar), braised, lean and fat|247|28.1|15|0|0
Pork, shoulder chops (collar), raw, lean and fat|186|18.5|12.4|0|0
Pork, shoulder joint (collar), pot-roasted, lean|201|30|9|0|0
Pork, shoulder joint (collar), pot-roasted, lean and fat|260|24.4|18|0|0
Pork, shoulder joint (collar), raw, lean and fat|218|17.6|16.4|0|0
Pork, shoulder steaks (collar), grilled, lean and fat|292|29.2|19.5|0|0
Pork, shoulder steaks (collar), raw, lean and fat|168|18.7|10.4|0|0
Pork, spare ribs, 'barbecue style'|302|20.8|22.3|4.9|0.8
Pork, spare ribs, 'barbecue style', meat only, reheated|281|26.3|17.1|5.8|0.6
Pork, spare ribs, in black bean sauce, meat and sauce only|216|14.3|14.5|5.8|0.3
Pork, spare ribs, raw, lean and fat|195|18.7|13.4|0|0
Pork, stir-fried with vegetables|103|16.4|2.9|2.6|0.5
Pork, sweet and sour, made with lean pork|162|14.5|6.3|11|0.5
Pork, sweet and sour, made with sweet and sour cook in sauce|148|15.3|4.9|11.4|0.4
Pork, trotters and tails, boiled with added salt|280|19.8|22.3|0|0
Porridge oats, unfortified|381|10.9|8.1|70.7|7.8
Porridge oats, unfortified, cooked, made up with semi-skimmed milk|84|4.6|2.3|12.1|1
Porridge, made with milk and water|72|3.1|1.9|11.2|1
Porridge, made with water|47|1.4|1|8.8|1
Porridge, made with whole milk|112|4.9|4.7|13.3|0.9
Port|157|0.1|0|12|0
Pot savouries|365|11.6|10.9|58.8|
Pot savouries, made up|103|3.3|3.1|16.7|
Potato cakes, fried in rapeseed oil|210|3.9|8.4|31.4|2.1
Potato chips, crinkle cut, frozen, fried in corn oil|290|3.6|16.7|33.4|2.2
Potato chips, fine cut, from fast food outlets|290|3.5|14.2|39.7|3.8
Potato chips, fine cut, frozen, fried in blended vegetable oil|364|4.5|21.3|41.2|2.4
Potato chips, fine cut, frozen, fried in corn oil|364|4.5|21.3|41.2|2.7
Potato chips, fried in commercial oil, from takeaway fish and chip shops|214|3.5|8.4|33.2|3.2
Potato chips, fried in corn oil|197|3.2|6.7|33.1|3.4
Potato chips, fried in palm oil, from takeaway fish and chip shops|214|3.5|8.4|33.2|3.2
Potato chips, fried in rapeseed oil|202|3.6|6.7|34.1|3.4
Potato chips, fried in rapeseed oil, from takeaway fish and chip shops|214|3.5|8.4|33.2|3.2
Potato chips, fried in sunflower oil|197|3.2|6.7|33.1|3.4
Potato chips, microwave, cooked|221|3.6|9.6|32.1|2.9
Potato chips, oven ready, no batter, baked|189|3.2|4.9|35.3|3.5
Potato chips, oven ready, with batter, baked|202|3.4|6.1|35.6|3.3
Potato chips, straight cut, frozen, fried in blended oil|273|4.1|13.5|36|2.4
Potato chips, straight cut, frozen, fried in corn oil|273|4.1|13.5|36|2.4
Potato chips, thick cut, frozen, fried in corn oil|234|3.6|10.2|34|2.4
Potato crisps, fried in sunflower oil|493|6.2|28.8|55.8|4.4
Potato crisps, low fat|458|6.6|21.5|63.5|5.9
Potato croquettes, fried in blended oil|214|3.7|13.1|21.6|1.3
Potato powder, instant, made up with semi-skimmed milk|67|2.4|0.5|14.2|1
Potato powder, instant, made up with skimmed milk|66|2.4|0.1|14.2|1
Potato powder, instant, made up with water|57|1.5|0.1|13.5|1.2
Potato powder, instant, made up with whole milk|76|2.4|1.2|14.8|1
Potato powder, instant, raw|320|8.4|0.6|74.9|7.7
Potato products, shaped, frozen, baked|190|2.5|8.3|28.1|2.7
Potato rings|480|3.6|22.4|70.5|2.6
Potato snacks, pringle-type, fried in vegetable oil|519|4.3|31.8|57.4|2.9
Potato wedges, cooked|176|2.8|5.5|30.6|4.3
Potato, leek and celery bake|122|4.4|6.5|12.6|0.8
Potatoes with onions and eggs, fried|316|7.8|23.8|19.1|1.4
Potatoes, duchesse|124|3.1|5.1|17.5|1.6
Potatoes, new and salad, boiled in salted water, flesh and skin|68|1.8|0.1|14.9|1.8
Potatoes, new and salad, boiled, flesh and skin|68|1.8|0.1|14.9|1.8
Potatoes, new and salad, raw|68|1.7|0.1|16.1|1.8
Potatoes, new, frozen, 'roast' in corn oil|157|2.5|6.6|23.4|3
Potatoes, old, baked|77|2.2|0.1|18|1.4
Potatoes, old, baked, flesh and skin|97|2.5|0.2|22.6|2.6
Potatoes, old, boiled|74|1.8|0.1|17.5|1.6
Potatoes, old, boiled in salted water|74|1.8|0.1|17.5|1.6
Potatoes, old, mashed with butter|102|1.9|3.9|15.9|1.4
Potatoes, old, mashed with reduced fat spread|93|1.8|2.8|15.9|1.4
Potatoes, old, microwaved, flesh and skin|92|2.6|0.1|21.5|2.7
Potatoes, old, potato wedges, with skin, cooked in sunflower oil|145|2.9|3.8|26.5|3
Potatoes, old, raw|82|1.9|0.1|19.6|2
Potatoes, old, roasted in corn oil|161|2.6|5.7|26.4|2.7
Potatoes, old, roasted in lard|161|2.6|5.7|26.4|2.7
Potatoes, old, roasted in rapeseed oil|161|2.6|5.7|26.4|2.7
Potatoes, old, roasted in sunflower oil|161|2.6|5.7|26.4|2.7
Potatoes, old, wedges, with skin, cooked in rapeseed oil|145|2.9|3.8|26.5|3
Poussin, raw, meat and skin|202|19.1|13.9|0|0
Prawn crackers|570|0.3|39|58.2|0.9
Prawns, king, grilled from raw|102|23.5|0.9|0|0
Prawns, king, purchased cooked|68|16.2|0.4|0|0
Prawns, king, raw|77|17.6|0.7|0|0
Prawns, standard, dried|377|83.1|4.9|0|0
Prawns, standard, purchased cooked|70|15.4|0.9|0|0
Pre-mixed spirit based drinks|52|0|0|8|0
Prickly pears, flesh and seeds|49|0.7|0.3|11.5|
Profiteroles with sauce, frozen|346|5.5|25.7|24.6|1.4
Prune juice|57|0.5|0.1|14.4|0
Prunes, canned in juice, whole contents|79|0.7|0.2|19.7|2.4
Prunes, flesh and skin|160|2.8|0.5|38.4|6.5
Prunes, flesh and skin, stewed with sugar|103|1.3|0.2|25.5|3.1
Prunes, flesh and skin, stewed without sugar|81|1.4|0.3|19.5|3.3
Prunes, ready-to-eat, semi-dried|149|2.3|0.3|36.5|5.2
Pudding, Christmas|316|5|9.8|54.6|
Pudding, Eve's pudding|252|3.3|13.4|31.4|1.4
Pudding, Queen of Puddings|195|5|7.6|34.2|
Pudding, bread and butter|137|6.3|5.3|17|0.3
Pudding, rice, canned|85|3.3|1.3|16.1|0.1
Pudding, rice, canned, low fat|81|3.5|0.8|16|0.1
Pudding, rice, with semi-skimmed milk|127|4.2|4.4|19|0.1
Pudding, rice, with skimmed milk|114|4.3|2.9|19.1|0.1
Pudding, rice, with whole milk|145|4.2|6.5|18.9|0.1
Pudding, sponge|327|5.7|14.6|46.2|1.4
Pudding, sponge, canned|265|3.1|9.1|45.4|0.8
Pudding, sponge, with dried fruit|332|5.5|13.4|50.5|1.3
Pudding, sponge, with jam or treacle|333|5.3|13.3|51.1|1.2
Pudding, spotted dick|344|4.5|16.1|48.3|1.2
Pudding, suet|352|4.8|17.6|46.4|1.1
Pumpkin seeds|565|24.4|45.6|15.2|5.3
Pumpkin, boiled|12|0.6|0.3|1.9|1.1
Pumpkin, raw|13|0.7|0.2|2.2|1
Puri|366|7.2|22.3|36.5|3.5
Quiche, Lorraine|358|15.3|26|16.8|1.3
Quiche, Lorraine, shortcrust pastry|269|9.1|17.6|19.7|1.3
Quiche, Lorraine, wholemeal pastry|354|15.8|24.9|18|2.3
Quiche, cheese and egg|305|12.5|22.3|14.6|1.2
Quiche, cheese and egg, wholemeal|294|13|20.4|15.6|2.1
Quiche, mushroom|278|9.9|20|15.5|1.4
Quiche, mushroom, wholemeal|267|10.5|18.1|16.6|2.4
Quiche, vegetable|289|8.1|19.7|21.2|2.8
Quinces|26|0.3|0.1|6.3|
Quinoa, raw|309|13.8|5|55.7|7
Quorn korma|140|3.7|7|16.7|
Quorn, pieces, as purchased|73|14|1.4|1.1|8.3
Rabbit, raw, meat only|137|21.9|5.5|0|0
Rabbit, stewed, meat only|114|21.2|3.2|0|0
Raddiccio, raw|14|1.4|0.2|1.7|1.8
Radish leaves, raw|33|3.5|0.5|3.5|
Radish, red, flesh and skin, raw|12|0.7|0.4|1.4|1.1
Radish, white/mooli, raw|15|0.8|0.1|2.9|
Raisins, dried|256|3|1|62.6|2.7
Raita|57|4.4|2.4|5.8|0.4
Raita, yogurt and gram flour|103|3.3|6.6|8.1|1.4
Rambutan|69|1|0.4|16.3|
Rape leaves, raw|37|3.8|0.3|4.8|
Raspberries, raw|25|0.8|0.3|5.1|3.7
Raspberries, stewed with sugar|63|1.2|0.3|15|2.2
Raspberries, stewed without sugar|24|1.4|0.3|4.4|2.4
Ratatouille|82|1.2|7|3.8|1.7
Re-fried beans|169|7.1|8.6|15|5.6
Red pea loaf|127|9.2|3.4|15.6|6
Red rice, boiled|129|3|1.2|28.2|1.4
Red snapper, fried in sunflower oil|126|24.5|3.1|0|0
Red snapper, raw|90|19.6|1.3|0|0
Redcurrants, raw|21|1.1|0|4.4|3.4
Redcurrants, stewed with sugar|53|0.9|0|13.3|2.7
Redcurrants, stewed without sugar|17|0.9|0|3.8|2.9
Redfish, raw|98|18.4|2.7|0|0
Relish, corn/cucumber/onion|144|1|0.3|36.6|1.5
Relish, tomato based|114|1.2|0.1|27.6|1.3
Rhubarb, stems only, raw|7|0.9|0.1|0.8|1.4
Rhubarb, stems only, stewed with sugar|48|0.9|0.1|11.5|1.2
Rhubarb, stems only, stewed without sugar|14|1|0.6|1.2|1.3
Rice and black-eye beans|170|5.6|2.2|34.1|1.4
Rice and black-eye beans, brown rice|164|5.9|2.4|31.6|1.8
Rice and pigeon peas|163|4.9|2.2|33.1|
Rice and pigeon peas, brown rice|157|5.2|2.3|30.8|
Rice and red kidney beans|158|5.2|2.1|31.5|2.3
Rice and red kidney beans, brown rice|152|5.5|2.3|29.1|2.4
Rice and split peas|186|5.8|2.5|37.3|1.2
Rice and split peas, brown rice|179|6.2|2.7|34.7|1.7
Rice, Thai fragrant, boiled|133|2.3|0.4|32.1|0
Rice, Thai fragrant, raw|352|6.4|1.1|84.5|0.8
Rice, brown, basmati, boiled|131|3.3|1.1|28.7|1.2
Rice, brown, basmati, raw|355|8.9|3.1|77.6|3.3
Rice, brown, easy cook, boiled|157|3.2|1.3|35.3|1.5
Rice, brown, easy cook, raw|366|7.5|3.1|82.1|3.5
Rice, brown, wholegrain, boiled|132|3.6|0.9|29.2|1.5
Rice, brown, wholegrain, raw|333|7.7|1.5|77|3
Rice, egg fried|186|4.3|4.9|33.3|1.1
Rice, egg fried, ready cooked, re-heated, not takeaway|169|3.9|5.3|28.1|2.8
Rice, pilau, plain|134|2.5|3.7|24.3|0.6
Rice, ready-cooked, "plain", re-heated|161|4.1|1.9|33.9|1.1
Rice, red, raw|356|7|2.9|80.4|4.1
Rice, savoury, including chicken, beef, mushroom and vegetable varieties, dried, cooked|155|3.7|1.4|34|1.7
Rice, savoury, including chicken, beef, mushroom and vegetable varieties, dried, uncooked|369|8|2.7|83.3|3.6
Rice, white, Italian "Arborio" risotto, boiled|138|3.2|0.5|32.2|0
Rice, white, Italian Arborio risotto, raw|354|6.4|1|85.2|1.4
Rice, white, basmati, boiled|117|2.8|0.7|26.5|0.6
Rice, white, basmati, easy cook, boiled|138|3.5|0.4|32.2|0
Rice, white, basmati, easy cook, raw|350|8.1|0.4|83.8|1.4
Rice, white, basmati, raw|351|8.1|0.5|83.7|1.1
Rice, white, long grain, boiled|131|2.8|0.4|31.1|0.5
Rice, white, long grain, easy cook, boiled|146|3|0.4|34.7|0.7
Rice, white, long grain, easy cook, raw|347|7|1.1|82.3|1.7
Rice, white, long grain, raw|355|6.7|1|85.1|1.1
Rice, white, pudding, raw|352|5.6|0.9|85.6|1
Rice, wild, boiled|145|5.3|0.6|31.7|2.5
Rice, wild, raw|343|12.2|1.1|75.8|4.3
Risotto, chicken|173|8.9|3.3|25.3|0.8
Risotto, plain|184|3.3|4.7|35.6|0.9
Risotto, vegetable, brown rice|136|4|6.2|17.3|2.4
Risotto, white rice, vegetable|139|3.8|6.1|18.5|2.2
Rissoles, brown rice, fried in sunflower oil|216|5.6|8.8|30.8|2.5
Rissoles, brown rice, fried in vegetable oil|216|5.6|8.8|30.8|2.5
Rissoles, chick pea, fried in sunflower oil|243|8|16.7|16|4.1
Rissoles, chick pea, fried in vegetable oil|243|8|16.7|16|4.1
Rissoles, lentil, fried in sunflower oil|211|8.9|10.5|22|3.6
Rissoles, lentil, fried in vegetable oil|211|8.9|10.5|22|3.6
Rissoles, vegetable, fried in sunflower oil|121|1.5|7.2|13.2|1.3
Rissoles, vegetable, fried in vegetable oil|121|1.5|7.2|13.2|1.3
Rock Salmon/Dogfish, in batter, fried in blended oil|295|14.7|21.9|10.3|0.4
Rock Salmon/Dogfish, in batter, fried in retail blend oil|295|14.7|21.9|10.3|0.4
Rock Salmon/Dogfish, in batter, fried in sunflower oil|295|14.7|21.9|10.3|0.4
Rock Salmon/Dogfish, raw|154|16.6|9.7|0|0
Rock cakes|386|5.3|14.8|61.8|1.4
Rocket, raw|18|3.6|0.4|0|1.7
Roe, cod, hard, coated in batter, fried|189|12.4|11.8|8.9|0.2
Roe, cod, hard, raw|104|21.7|1.9|0|0
Roe, herring, soft, raw|91|16.8|2.6|0|0
Rohu, raw|79|16.6|1.4|0|0
Rosemary, dried|331|4.9|15.2|46.4|42.6
Rosemary, fresh|99|1.4|4.4|13.5|12.4
Roulade, spinach|182|10.1|13.3|4.5|1.1
Rum baba|222|3.7|7.7|33.1|0.9
Rusks|396|6.5|10.7|73|2.4
Saag|111|3.3|8.8|5|2.3
Saffron|310|11.4|5.9|61.5|
Sage, dried, ground|315|10.6|12.7|42.7|
Sage, fresh|119|3.9|4.6|15.6|
Sago, raw|355|0.2|0.2|94|0.5
Salad cream|326|1.5|26.7|21.2|0.5
Salad cream, reduced fat|157|1|10.6|15.5|0.5
Salad, Greek|131|2.7|12.6|1.9|0.9
Salad, Waldorf|196|1.5|17.8|7.9|1.1
Salad, beetroot and onion in French dressing|71|1.9|3.1|9.5|
Salad, green|13|1|0.4|1.6|1.1
Salad, pasta, vegetables and mayonnaise|150|3.7|7.9|17.5|1.4
Salad, potato, with French dressing|111|1.5|5|15.8|1.5
Salad, potato, with mayonnaise|239|1.6|20.6|12.7|1.2
Salad, rice|168|3.1|7|24.5|0.8
Salad, rice, brown|160|3.5|7.3|21.6|1.2
Salad, tomato and onion|45|0.6|2.7|4.9|1.3
Salad, wholemeal pasta, with vegetables and mayonnaise|131|3.1|7.5|13.8|2.7
Salami|438|20.9|39.2|0.5|0.4
Salami snack|504|25.1|44|1.9|0.5
Salmis of pheasant|106|9.9|5.6|2.4|0.4
Salmon en croute|288|11.8|19.1|18|
Salmon, farmed, baked|232|25.2|14.6|0|0
Salmon, farmed, grilled|239|24.6|15.6|0|0
Salmon, farmed, raw|217|20.4|15|0|0.2
Salmon, farmed, steamed|261|23.6|18.5|0|0
Salmon, pink, canned in brine, drained|138|23.6|4.8|0|0
Salmon, red, canned in brine, drained|160|23.5|7.3|0|0
Salmon, red, canned in brine, skinless and boneless, drained|153|23.2|6.7|0|0
Salmon, smoked (cold-smoked)|184|22.8|10.1|0.5|0
Salmon, smoked (hot-smoked)|186|25.4|8.8|1.3|0
Salmon, wild, baked|215|26.5|12.1|0|0
Salmon, wild, grilled|210|25.9|11.8|0|0
Salmon, wild, raw|179|22.1|10.1|0|0
Salmon, wild, steamed|206|25.3|11.6|0|0
Salt|0|0|0|0|0
Salted fish, Chinese, bones removed, steamed|155|33.9|2.2|0|0
Sambar|49|3.1|0.9|7.7|2.4
Samosas, lamb, baked|288|11.1|17.5|23.1|2.3
Samosas, lamb, deep fried in rapeseed oil|379|8.1|31.5|16.9|1.7
Samosas, vegetable|217|5.1|9.3|30|3.5
Sandwich, white bread, bacon, lettuce and tomato|230|8.2|11.9|24.1|1.5
Sandwich, white bread, cheddar cheese and pickle|282|12|14.4|27.7|1.5
Sandwich, white bread, chicken salad|172|10.7|4.9|22.5|1.4
Sandwich, white bread, egg mayonnaise|243|8.8|11.2|28.5|1.5
Sandwich, white bread, ham salad|163|8.2|4.1|25|1.6
Sandwich, white bread, tuna mayonnaise|237|12.5|10.2|25.3|1.4
Sapodilla|69|0.6|0.9|15.5|
Sardines, canned in brine, drained|170|22.1|9.1|0|0
Sardines, canned in olive oil, drained|220|23.3|14.1|0|0
Sardines, canned in sunflower oil, drained|220|23.3|14.1|0|0
Sardines, canned in tomato sauce, whole contents|175|18.5|10.8|0.9|0
Sardines, grilled|172|25.4|7.8|0|0
Sardines, raw|134|19.8|6.1|0|0
Sauce, Chinese cook in, sweet & sour|94|0.5|1|22.1|0.8
Sauce, Chinese stir fry|92|1.4|1.3|19.9|0.9
Sauce, Indian cook in, korma/tikka masala|133|1.7|9.5|10.9|2.5
Sauce, cheese, packet mix, dry|486|19.3|28.4|40.9|1.7
Sauce, curry, onion, with butter|252|1.2|24.7|6.6|1.6
Sauce, curry, onion, with vegetable oil|298|1|30|6.5|1.6
Sauce, curry, sweet, UK type|92|1.1|5.7|9.8|1.4
Sauce, curry, tomato and onion|201|1.7|19.2|6.1|2
Sauce, dry, casserole mix|330|9.7|3.9|68.2|
Sauce, dry, casserole mix, made up|35|1.1|0.4|7.3|
Sauce, duck a l'orange|66|0.5|3.7|7.1|0
Sauce, pasta, carbonara type|151|4.9|13|3.8|1.3
Sauce, pasta, four cheese|129|5.1|9.7|5.8|1.3
Sauce, pasta, tomato based, for bolognese|44|1.5|1.3|6.9|2
Sauce, pasta, tomato based, napoletana|65|1.5|3.8|6.5|2.3
Sauce, pasta, tomato based, reduced fat|33|1.4|0.3|6.7|2
Sauce, pasta, tomato based, with added vegetables|46|1.4|2.1|5.7|2.4
Sauce, pasta, white, with ham and mushrooms|129|7.3|10.6|1|0.4
Sauce, sweet and sour, take-away|157|0.2|3.4|32.8|
Sauce, tomato and mushroom|46|1.4|2|6|1.5
Sauce, tomato based|70|1.5|4.5|6.5|1.3
Sauce, traditional cook in, tomato based|43|0.9|1|8.1|1.5
Sauce, traditional cook in, white sauce based|105|1.6|8.6|5.7|2.3
Sauces, Indian cook in, other|67|1.4|3.2|8.7|2.5
Sauerkraut|9|1.1|0|1.1|2.2
Sausage roll, flaky pastry, ready-to-eat|352|8.4|24.1|27|3.4
Sausage rolls, short pastry|395|9.9|28.8|25.6|3.3
Sausages, beef, fried in vegetable oil|267|17.6|17.4|10.7|1.6
Sausages, beef, grilled|265|17.2|17.2|11|1.6
Sausages, beef, raw|258|12.7|19.5|8.4|1.5
Sausages, pork, chilled, fried in vegetable oil|308|13.9|23.9|9.9|2.1
Sausages, pork, chilled, grilled|294|14.5|22.1|9.8|2.3
Sausages, pork, frozen, fried in vegetable oil|316|13.8|24.8|10|2.1
Sausages, pork, frozen, grilled|289|14.8|21.2|10.5|2.3
Sausages, pork, raw|309|11.9|25|9.6|2.8
Sausages, pork, reduced fat, fried in vegetable oil|144|14.9|5.7|8.8|2.3
Sausages, pork, reduced fat, grilled|160|16.2|6.1|10.7|2.5
Sausages, pork, reduced fat, raw|141|14.4|5.6|8.7|2.3
Sausages, premium, fried in vegetable oil|256|17.9|19.5|2.5|
Sausages, premium, grilled|275|19|21.1|2.3|0.6
Sausages, premium, raw|254|13.8|21|2.6|0.5
Sausages, vegetarian, baked/grilled|179|14.9|9.4|9.2|2.6
Saveloy, unbattered|296|13.8|22.3|10.8|0.8
Scallops, steamed|118|23.2|1.4|3.4|0
Scampi, coated in breadcrumbs, baked|232|11.6|10.5|24.3|1.5
Scampi, coated in breadcrumbs, fried in sunflower oil|243|10.6|13|22.2|1.4
Scampi, in breadcrumbs, frozen, fried in rapeseed oil|243|10.6|13|22.2|1.4
Scones, cheese|358|10.1|16.4|45.3|2.1
Scones, fruit|338|6.5|11.2|56.2|2.9
Scones, fruit, wholemeal|322|7.7|11.1|50.8|4.8
Scones, plain|352|7.2|12.7|55.9|2.4
Scones, potato|279|4.8|13.6|36.8|1.9
Scones, wholemeal|319|8.2|12.3|46.6|5.8
Scotch broth|74|6.8|3.5|4|0.9
Scotch eggs|241|12|16|13.1|1.7
Scotch pancakes|270|6.6|9.8|41.1|1.7
Seafood selection|87|15.6|1.5|2.9|0
Seafood sticks|102|7.3|1.9|14.9|0
Seakale, stem only, boiled|8|1.4|0|0.6|
Seaweed, Irish moss, raw|8|1.5|0.2|0|12.3
Semolina, raw|349|10.6|1.6|77.9|2.9
Sesame prawn toast|382|12.9|29.8|16.7|3.6
Sesame seeds|598|18.2|58|0.9|7.9
Sev/ganthia|478|18.8|25.1|47.1|8.4
Sevyian|119|3.8|3.1|20.2|1
Shallots, raw|20|1.5|0.2|3.3|1.4
Shandy, 50% lager|23|0.2|0|2.9|0
Shandy, bottled or canned|24|0|0|5|0
Shark, raw|102|23|1.1|0|0
Sharon fruit|73|0.8|0|18.6|1.6
Shepherd's pie|107|5.9|5.4|9.5|0.9
Shepherd's pie, vegetable|114|4.5|3.9|16.1|2.4
Sherry, medium|116|0.1|0|5.9|0
Shish kebab in pitta bread with salad|149|13.6|4.1|15.4|1.2
Shish kebab, meat only|206|29|10|0|0
Shish kebabs, with onions and peppers|206|12.8|15.2|4.6|1.2
Shortbread|515|5.3|29|62.2|2.2
Shortcake, caramel, chocolate covered|466|4.7|27.3|53.6|2.3
Shrimps, boiled|117|23.8|2.4|0|0
Shrimps, canned in brine, drained|94|20.8|1.2|0|0
Shrimps, dried|245|55.8|2.4|0|0
Shrimps, frozen|73|16.5|0.8|0|0
Skate, grilled|79|18.9|0.5|0|0
Skate, raw|64|15.1|0.4|0|0
Smartie-type sweets|456|5.4|17.5|73.9|
Smoothies|49|0.5|0.1|12.2|1
Sorbet, fruit|97|0.2|0.3|24.8|1
Souffle, cheese|237|11.6|16.8|10.8|0.4
Souffle, plain|177|7.7|11.9|10.5|0.4
Soup, French onion|41|0.9|2.2|5|1.3
Soup, broccoli and stilton, carton, chilled|51|2.3|3.1|3.8|
Soup, carrot and coriander, carton, chilled|45|0.9|2.6|4.7|1
Soup, carrot and orange|20|0.3|0.5|3.8|1.7
Soup, chicken noodle, dried|322|17.1|4.8|56|4.3
Soup, chicken noodle, dried, as served|19|1|0.3|3.2|0.2
Soup, chicken, cream of, canned|58|1.7|3.8|4.5|0
Soup, chicken, cream of, canned, condensed|85|2.6|5.8|6|0
Soup, cream of tomato, canned|51|0.9|2|7.8|0.6
Soup, gazpacho|46|0.8|3.6|2.9|0.7
Soup, goulash|106|7.7|5.8|7.2|1.2
Soup, instant, dried, as purchased|384|5.9|13.4|64.1|5.6
Soup, instant, dried, as served|37|0.6|1.3|6.2|0.5
Soup, lentil|121|5.9|4.8|14.6|1.4
Soup, lentil, canned|46|3.1|0.2|8.5|1.2
Soup, low calorie, canned|33|0.9|0.7|6.2|0.7
Soup, minestrone|60|2.1|2.3|7.6|0.9
Soup, minestrone, canned|31|1.1|0.2|6.6|0.9
Soup, mulligatawny|90|1.9|6.4|8.1|0.8
Soup, mushroom, carton, chilled|48|1.5|2.7|4.9|0.3
Soup, mushroom, cream of, canned|46|1.1|3|3.9|0.1
Soup, oxtail, canned|44|2.4|1.7|5.1|0.1
Soup, pea and ham|73|4.1|2.2|9.8|1.4
Soup, potato and leek|56|1.5|2.2|6.2|0.8
Soup, tomato, carton, chilled|37|0.9|1.9|4.3|1.4
Soup, vegetable|55|1|4.2|3.7|0.9
Soup, vegetable, canned|39|1.4|0.6|7.4|1.5
Soy sauce, light and dark varieties|79|3|0|17.9|0
Spaghetti bolognese|151|8.1|6.1|17.2|1.2
Spaghetti bolognese, meat and sauce only, reheated|108|9.3|5.7|5.3|0.9
Spaghetti bolognese, reheated, with spaghetti|126|6.6|2.8|20|1.2
Spinach, baby, boiled|20|3.2|0.7|0.2|1.2
Spinach, baby, raw|16|2.6|0.6|0.2|1
Spinach, dried|211|24.3|6.9|13.8|18.2
Spinach, frozen, boiled|21|3.1|0.8|0.5|2.1
Spinach, mature, boiled|19|2.2|0.8|0.8|2.1
Spinach, mature, raw|25|2.8|0.8|1.6|2.1
Spirits, 40% volume|222|0|0|0|0
Sprats, fried|415|24.9|35|0|0
Sprats, raw|172|18.3|11|0|0
Spring greens, boiled|20|1.9|0.7|1.6|2.6
Spring greens, raw|33|3|1|3.1|3.4
Spring onions, bulbs and tops, raw|23|2|0.5|3|1.5
Spring onions, bulbs only, raw|35|0.9|0|8.5|1.7
Spring rolls, meat|242|6.5|16.4|18.2|2
Squash, acorn, baked|56|1.1|0.1|12.6|3.2
Squash, acorn, raw|40|0.8|0.1|9|2.3
Squash, butternut, baked|39|1.4|0.2|8.4|2.1
Squash, butternut, boiled|24|0.9|0.1|5.1|1.3
Squash, butternut, raw|36|1.1|0.1|8.3|1.6
Squash, spaghetti, baked|23|0.7|0.3|4.3|2.1
Squash, spaghetti, raw|26|0.6|0.6|4.6|2.3
Squid, dried|313|63.3|4.6|4.8|0
Squid, raw|81|15.4|1.7|1.2|0
Star fruit|32|0.5|0.3|7.3|1.3
Steak and kidney pudding|210|10.7|10.9|18.6|0.9
Stew, Irish|119|7.3|6.2|9.4|1.5
Stew, Irish, made with lean lamb|107|7.6|4.9|8.6|1.5
Stew, beef|105|11.9|4.6|4.8|1.1
Stew, beef, made with lean beef|93|12.2|3.1|4.8|1.1
Stew, beef, with dumplings|190|10.1|10|16.2|0.9
Stir-fry beef with green peppers and blackbean sauce|103|10.5|5.6|2.7|
Stock gel|163|6.7|3.6|27.8|1.8
Stock, chicken, ready made|12|2.3|0.2|0.2|0.3
Stout, Guinness|37|0.4|0|3.2|0
Strawberries, raw|30|0.6|0.5|6.1|3.8
Strudel, fruit filled, frozen|241|2.7|13.5|29.1|5.4
Stuffing mix, dried|338|9.9|5.2|67.2|4.7
Stuffing mix, dried, assorted flavours, made up|97|2.8|1.5|19.3|1.3
Stuffing, sage and onion|253|5.6|13.3|29.4|
Suet, shredded|826|0|86.7|12.1|0.5
Suet, vegetable, reduced fat|718|2.5|65.7|31.1|1.3
Sugar apple|69|1.6|0.3|16.1|
Sugar, Demerara|394|0.5|0|100|0
Sugar, brown|380|0.1|0|100|0
Sugar, icing|393|0|0|100|0
Sugar, white|394|0|0|100|0
Sultanas|275|2.7|0.4|69.4|2
Sunflower seeds|576|19.8|47.5|18.6|6
Sunflower seeds, toasted|602|20.5|49.2|19.3|6.2
Sushi, salmon nigiri|152|8.7|2.5|25.2|1.2
Sushi, tuna nigiri|170|8.4|2.5|30.3|1.2
Sushi, vegetable|148|3.4|1.3|32.8|1.6
Swede, boiled|26|0.7|0.1|5.8|3
Swede, raw|24|0.7|0.3|5|1.9
Sweet and sour chicken|194|7.6|10|19.7|
Sweet and sour pork|176|12.7|8.3|11.6|0.5
Sweet and sour pork, battered|240|7.8|13.9|22.4|1.2
Sweet potato and onion layer|124|3.4|1.8|23.3|2.2
Sweet potato, baked|115|1.6|0.4|27.9|5.2
Sweet potato, boiled|58|1.7|0.2|13|2.7
Sweet potato, raw|87|1.2|0.3|21.3|2.4
Sweet potato, steamed|84|1.1|0.3|20.4|2.7
Sweet potato, wedges, flesh and skin, baked in rapeseed oil|139|2.9|3.9|24.7|5.2
Sweetbread, lamb, fried in corn oil|217|28.7|11.4|0|0
Sweetbread, lamb, raw|131|15.3|7.8|0|0
Sweetcorn kernels, canned in water, drained|78|2.6|1.7|13.9|3.1
Sweetcorn, baby, boiled|31|2.2|0.6|4.6|2.4
Sweetcorn, baby, stir-fried in rapeseed oil|84|2.5|6|5.4|2.8
Sweetcorn, dried|251|13.4|7.1|35.5|9.7
Sweetcorn, kernels, boiled 'on the cob'|67|3.6|1.9|9.5|5.1
Sweetcorn, kernels, raw|60|3.4|1.8|8.1|1.5
Sweets, boiled|327|0|0|87.1|0
Sweets, chew sweets|377|0.9|6|85.1|0
Sweets, sherbert|355|0.6|0|93.9|0
Swordfish, grilled|139|22.9|5.2|0|0
Swordfish, raw|109|18|4.1|0|0
Syrup, corn, dark|282|0|0|76.6|0
Syrup, golden|298|0.3|0|79|0
Szechuan prawns with vegetables|83|7.8|4.7|2.5|1.2
Tabouleh|119|2.6|4.6|17.2|
Tahini paste|607|18.5|58.9|0.9|8
Tamarillos, flesh and seeds|28|2|0.3|4.7|
Tamarind|238|2.3|0.3|56.5|
Tamarind leaves, fresh|115|5.8|2.1|18.2|
Tamarind pulp|273|3.2|0.3|64.5|
Tannia, raw|107|1.3|0.4|24.5|2.3
Tapioca, raw|359|0.4|0.1|95|0.4
Taramasalata|517|3.2|52.9|7.4|0.3
Taro leaves, raw|35|4.4|0.9|2.6|
Taro leaves, steamed|19|2.4|0.5|1.4|
Taro, baked|130|1.7|0.2|32.4|3
Taro, boiled|91|1.2|0.2|22.4|2.1
Taro, raw|106|1.4|0.2|26.2|2.4
Taro, steamed|99|1.3|0.2|24.5|2.2
Tarragon, dried, ground|295|22.8|7.2|42.8|
Tarragon, fresh|49|3.4|1.1|6.3|
Tart, bakewell|454|6.9|30.4|40.8|1.5
Tart, custard, large|275|5.8|17.4|25.2|1.7
Tart, mincemeat, one crust|385|3.1|17.9|56.4|1.7
Tartare sauce|299|1.3|24.6|17.9|0.6
Tartlets, strawberry|202|2.4|10.1|27.2|2.2
Tarts, bakewell, iced|411|3.1|16.8|65.9|1.1
Tarts, custard, individual|263|6.7|14.3|28.7|1.1
Tarts, jam|382|3.4|16.8|58|
Tarts, jam, wholemeal|366|4.2|14|59.6|
Tea, Chinese, leaves, infusion|1|0.1|0|0.2|0
Tea, black, infusion|0|0.1|0|0|0
Tea, black, infusion, strong|0|0.1|0|0|0
Tea, black, infusion, weak|0|0.1|0|0|0
Tea, green, infusion|0|0.1|0|0|0
Tea, herbal, infusion|1|0|0|0.2|0
Tea, infusion, with semi-skimmed milk|7|0.5|0.2|0.7|0
Tea, infusion, with whole milk|8|0.4|0.4|0.5|0
Tempeh|166|20.7|6.4|6.4|4.3
Tempeh burgers, fried in vegetable oil|188|8.3|7.9|22.2|1.3
Thyme, dried, ground|276|9.1|7.4|45.3|37
Thyme, fresh|95|3|2.5|15.1|12.3
Tigernuts|403|4.3|23.8|45.7|11.7
Tilapia, raw|85|17.8|1.5|0|0
Tinda subji|95|1.6|8.1|4.1|2.8
Tiramisu|244|4.2|14|27.1|1
Toad in the hole|285|12|17.9|20.2|2.4
Toad in the hole, made with skimmed milk and reduced fat sausages|175|13.6|5.2|19.7|2.1
Toffees, mixed|387|2.1|15.9|62.9|0
Tofu burger, baked|115|7.3|4|13.2|
Tofu spread|208|4.4|20.1|2.4|
Tofu, soya bean, steamed|73|8.1|4.2|0.7|
Tofu, soya bean, steamed, fried|261|23.5|17.7|2|
Tomato juice|14|0.8|0|3|0.6
Tomato ketchup|115|1.6|0.1|28.6|0.9
Tomato puree|67|4.4|0.2|12.9|4.7
Tomato sauce|89|2.2|5.5|8.6|1.4
Tomatoes, canned, whole contents|19|1.1|0.1|3.8|0.8
Tomatoes, cherry, raw|22|1.1|0.5|3.6|1.3
Tomatoes, standard, fried in corn oil|89|0.8|7.7|4.5|1.5
Tomatoes, standard, fried in rapeseed oil|89|0.8|7.7|4.5|1.5
Tomatoes, standard, grilled, flesh and seeds only|17|0.6|0.2|3.4|0
Tomatoes, standard, raw|14|0.5|0.1|3|1
Tomatoes, stuffed with rice|212|2.1|13.4|22.2|1.1
Tomatoes, stuffed with vegetables|95|1.7|6|8.9|2.6
Tongue, lamb, raw|193|15.3|14.6|0|0
Tongue, ox, meat only, pickled, raw|220|15.7|17.5|0|0
Tongue, ox, meat only, pickled, stewed|293|19.5|23.9|0|0
Tongue, ox, meat only, stewed|242|19.4|18.3|0|0
Tongue, sheep, meat only, stewed|289|18.2|24|0|0
Tonic water|22|0|0|5.9|0
Topic/Snickers and own brand equivalents|479|7.5|28.2|52.1|2.8
Tori ki subji|108|1.9|9.5|3.9|3
Torte, fruit|258|3.8|15.5|27.7|1.2
Tortilla chips fried in sunflower oil|504|7.2|27.4|60.8|5.9
Tortilla, wheat, soft|285|7.8|5.7|53.9|3.6
Trail mix|432|9.1|28.5|37.2|5.1
Treacle tart|380|3.8|15.9|59.2|1.7
Treacle, black|257|1.2|0|67.2|0
Trifle|167|2.7|7.9|21.6|0.4
Trifle, fruit|164|2.6|9|19.5|2.4
Trifle, with Dream Topping|152|2.8|5.9|22.1|0.4
Tripe and onions, stewed|93|8.4|1.4|9.4|1
Tripe, dressed, raw|33|7.1|0.5|0|0
Tripe, dressed, stewed in milk|100|14.8|4.5|0|0
Trout, brown, raw|112|19.4|3.8|0|0
Trout, brown, steamed|135|23.5|4.5|0|0
Trout, rainbow, baked|150|23.8|6.1|0|0
Trout, rainbow, raw|127|19.9|5.3|0|0
Truffles, mocha|488|6.2|24.9|63.8|2
Truffles, rum|529|6|32.9|54.2|2.1
Tuna, baked|136|32.3|0.8|0|0
Tuna, canned in brine, drained|109|24.9|1|0|0
Tuna, canned in sunflower oil, drained|159|25.4|6.4|0|0
Tuna, raw|107|25.2|0.7|0|0
Turbot, grilled|122|22.7|3.5|0|0
Turbot, raw|95|17.7|2.7|0|0
Turkey and pasta bake|130|12|5.6|7.2|1
Turkey slices|114|23|1.9|1.2|0
Turkey, breast, fillet, grilled, meat only|155|35|1.7|0|0
Turkey, dark meat, raw|104|20.4|2.5|0|0
Turkey, dark meat, roasted|177|29.4|6.6|0|0
Turkey, drumsticks, roasted, meat and skin|186|27.4|8.5|0|0
Turkey, drumsticks, roasted, meat only|162|27.5|5.8|0|0
Turkey, light meat, raw|105|24.4|0.8|0|0
Turkey, light meat, roasted|153|33.7|2|0|0
Turkey, meat, raw|105|22.6|1.6|0|0
Turkey, meat, roasted|166|31.2|4.6|0|0
Turkey, mince, stewed|176|28.6|6.8|0|0
Turkey, self-basting, light meat, roasted|163|31.7|4|0|0
Turkey, skin, dry, roasted|481|29.9|40.2|0|0
Turkey, skin, moist, roasted|372|21.6|31.7|0|0
Turkey, skin, raw|332|14|30.7|0|0
Turkey, stir-fried with vegetables|82|11.1|2.3|3.6|1.1
Turkey, strips, stir-fried in corn oil|164|31|4.5|0|0
Turkey, thighs, diced, casseroled, meat only|181|28.3|7.5|0|0
Turkey, whole, raw|133|21.6|5.2|0|0
Turkey, whole, roasted, meat and skin|190|30.9|7.4|0|0
Turkish delight, with nuts|348|4.1|2.6|82|0.3
Turkish delight, without nuts|295|0.6|0|77.9|0
Turnip tops, boiled|13|2.7|0|0.2|
Turnip, boiled|12|0.6|0.2|2|1.9
Turnip, raw|23|0.9|0.3|4.7|2.4
Twiglets|393|12.3|11.8|63.3|12.4
Tzatziki|76|3.4|5.5|3.4|0.3
Urad dahl|81|4.8|3.2|8.7|2.7
Veal, escalope, fried in corn oil|196|33.7|6.8|0|0
Veal, escalope, raw|106|22.7|1.7|0|0
Veal, mince, raw|144|20.3|7|0|0
Veal, mince, stewed|205|26.3|11.1|0|0
Vegeburger, grilled|161|16.6|7.2|8|4.5
Vegetable and cheese grill/burger, in crumbs, baked/grilled|240|7|14|23|1.6
Vegetable bake|121|4.3|5.9|13.7|1.2
Vegetable stir fry mix, fried in corn oil|64|2|3.6|6.4|
Vegetable stir fry mix, fried in rapeseed oil|64|2|3.6|6.4|
Vegetable stir fry mix, fried in sunflower oil|64|2|3.6|6.4|
Vegetables, mixed, cooked with onion, spice and tomatoes|82|2.4|5.3|6.6|3.3
Vegetables, mixed, frozen, boiled|42|3.3|0.5|6.6|
Vegetables, mixed, stir-fry type, frozen, fried in rapeseed oil|64|2|3.6|6.4|
Vegetables, stir-fried|52|1.8|4.1|2.1|2.1
Venison in red wine and port|88|9.7|2.5|3.4|0.6
Venison, meat only, raw|103|22.2|1.6|0|0
Venison, roast|165|35.6|2.5|0|0
Vermouth, dry|109|0.1|0|3|0
Vine leaves, stuffed with rice|263|2.6|17.8|23.8|
Vinegar|22|0.4|0|0.6|0
Wafers, plain ice cream wafers, not filled|368|10.5|3|79.7|3.4
Waffles|335|9|15.3|43|1.9
Walnuts, kernel only|688|14.7|68.5|3.3|3.5
Water chestnuts, raw|46|1.4|0.2|10.4|
Water, distilled|0|0|0|0|0
Watercress, raw|10|1.9|0.3|0|1.5
Welsh cakes|432|5.5|17.8|61.9|1.7
Welsh cheesecakes|420|5.3|23.8|49.2|1.9
Welsh rarebit|398|13.9|28.4|23.1|1.2
Welsh rarebit, wholemeal|387|14.4|27.4|22.1|3.5
Wheat, bulgur, raw|352|10.6|2|77.8|6.7
Wheatgerm|352|27.3|8.4|44.7|13.9
Whelks, boiled|89|19.5|1.2|0|0
White fish, dried, salted|148|34.5|1.1|0|0
White sauce, savoury, made with semi-skimmed milk|131|4.4|8|11.1|0.3
White sauce, savoury, made with skimmed milk|118|4.5|6.5|11.1|0.3
White sauce, savoury, made with whole milk|158|4.4|10.8|11.6|0.3
White sauce, sweet, made with semi-skimmed milk|146|4|6.7|18.6|0.3
White sauce, sweet, made with skimmed milk|134|4.1|5.3|18.7|0.3
White sauce, sweet, made with whole milk|163|4|8.6|18.6|0.3
Whitebait, in flour, fried|525|19.5|47.5|5.3|0.2
Whitecurrants, raw|26|1.3|0|5.6|3.4
Whitecurrants, stewed with sugar|57|1|0|14.2|2.7
Whitecurrants, stewed without sugar|22|1.1|0|4.8|2.9
Whiting, in crumbs, fried in blended oil|191|18.1|10.3|7|0.2
Whiting, in crumbs, fried in sunflower oil|191|18.1|10.3|7|0.2
Whiting, raw|81|18.7|0.7|0|0
Whiting, steamed|92|20.9|0.9|0|0
Wiener schnitzel|213|21.2|8.5|13.4|0.2
Wine, mulled wine|155|0.3|0.2|20.2|0.4
Wine, red|76|0.1|0|0.2|0
Wine, rose, medium|79|0.1|0|2.5|0
Wine, white, dry|75|0.1|0|0.6|0
Wine, white, medium|75|0.1|0|3|0
Wine, white, sparkling|84|0.3|0|5.1|0
Wine, white, sweet|94|0.2|0|5.9|0
Winkles, boiled|72|15.4|1.2|0|0
Worcestershire sauce|113|1.4|0.1|28.3|0
Yam, baked|153|2.1|0.4|37.5|1.7
Yam, boiled|118|1.6|0.2|29.3|2.3
Yam, raw|114|1.5|0.3|28.2|1.3
Yam, steamed|114|1.5|0.3|28.2|1.3
Yeast extract|180|40.7|0.4|3.5|0
Yeast, bakers, compressed|53|11.4|0.4|1.1|
Yeast, dried|169|35.6|1.5|3.5|
Yogurt, Greek style, fruit|137|4.8|8.4|11.2|0
Yogurt, Greek style, plain|133|5.7|10.2|4.8|0
Yogurt, low fat, fruit|78|4.2|1.1|13.7|0.3
Yogurt, low fat, hazelnut|91|4.4|1.5|16|0.9
Yogurt, low fat, plain|57|4.8|1|7.8|
Yogurt, low fat, toffee|91|3.8|0.9|18|0
Yogurt, soya, non-dairy alternative to yogurt, fruit|72|3.3|2|11|1
Yogurt, virtually fat free/diet, fruit|59|4.8|0.2|10.1|0.4
Yogurt, virtually fat free/diet, plain|54|5.4|0.2|8.2|0
Yogurt, whole milk, fruit|109|4|3|17.7|
Yogurt, whole milk, plain|79|5.7|3|7.8|0
Yogurt, whole milk, twin pot, not fruit|148|4.2|5.6|21.5|0.3
Yogurt, whole milk, twin pot, thick and creamy with fruit|106|4.1|3.2|16.2|1
Yorkshire pudding, made with semi-skimmed milk|197|6.7|8.3|25.6|1.1
Yorkshire pudding, made with skimmed milk|190|6.8|7.4|25.9|1.1
Yorkshire pudding, made with whole milk|211|6.7|9.8|25.8|1.1`;
