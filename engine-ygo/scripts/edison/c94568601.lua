--タイラント・ドラゴン
--not fully implemented
--Tyrant Dragon (GOAT)
--Learn Retro edison version (same as the Goat one, ported from its Goat-era script; the Edison text and rulings say the same, shared cards 2026-12-02): the second attack is only allowed right after its first, with no other monster attacking in between, unless that attack was a replay it did not make (goatformat.com rulings: "You cannot attack with another monster in between"; the "Scapegoat" replay example keeps it allowed).
--Only gains the extra attack if battled a monster
local s,id=GetID()
function s.initial_effect(c)
	local st={}
	--disable
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_FIELD)
	e1:SetCode(EFFECT_DISABLE)
	e1:SetRange(LOCATION_MZONE)
	e1:SetTargetRange(LOCATION_SZONE,LOCATION_SZONE)
	e1:SetTarget(s.distg)
	c:RegisterEffect(e1)
	--disable effect
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e2:SetCode(EVENT_CHAIN_SOLVING)
	e2:SetRange(LOCATION_MZONE)
	e2:SetOperation(s.disop)
	c:RegisterEffect(e2)
	--self destroy
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_FIELD)
	e3:SetCode(EFFECT_SELF_DESTROY)
	e3:SetRange(LOCATION_MZONE)
	e3:SetTargetRange(LOCATION_SZONE,LOCATION_SZONE)
	e3:SetTarget(s.distg)
	c:RegisterEffect(e3)
	--multiatk
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_SINGLE)
	e4:SetCode(EFFECT_EXTRA_ATTACK)
	e4:SetValue(1)
	e4:SetCondition(function(e) return s.atkcon(e) and s.nobetween(st) end)
	c:RegisterEffect(e4)
	--track another monster attacking after this card's first attack
	local e7=Effect.CreateEffect(c)
	e7:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e7:SetCode(EVENT_ATTACK_ANNOUNCE)
	e7:SetRange(LOCATION_MZONE)
	e7:SetOperation(function(e,tp) s.track(e,tp,st) end)
	c:RegisterEffect(e7)
	--spsummon cost
	local e5=Effect.CreateEffect(c)
	e5:SetType(EFFECT_TYPE_SINGLE)
	e5:SetCode(EFFECT_SPSUMMON_COST)
	e5:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_SINGLE_RANGE)
	e5:SetRange(LOCATION_GRAVE)
	e5:SetCost(s.spcost)
	e5:SetOperation(s.spcop)
	c:RegisterEffect(e5)
	--Double Snare
	local e6=Effect.CreateEffect(c)
	e6:SetType(EFFECT_TYPE_SINGLE)
	e6:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_UNCOPYABLE+EFFECT_FLAG_SINGLE_RANGE)
	e6:SetRange(LOCATION_MZONE)
	e6:SetCode(3682106)
	c:RegisterEffect(e6)
end
function s.distg(e,c)
	if not c:IsTrap() or c:GetCardTargetCount()==0 then return false end
	return c:GetCardTarget():IsContains(e:GetHandler())
end
function s.disop(e,tp,eg,ep,ev,re,r,rp)
	if not re:IsActiveType(TYPE_TRAP) then return end
	if not re:IsHasProperty(EFFECT_FLAG_CARD_TARGET) then return end
	local g=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	if not g or #g==0 then return end
	if g:IsContains(e:GetHandler()) then
		if Duel.NegateEffect(ev) and re:GetHandler():IsRelateToEffect(re) then
			Duel.Destroy(re:GetHandler(),REASON_EFFECT)
		end
	end
end
function s.atkcon(e)
	return Duel.GetFieldGroupCount(e:GetHandlerPlayer(),0,LOCATION_MZONE)>0 and not e:GetHandler():IsDirectAttacked()
end
local function oppsig(tp)
	local t={}
	for tc in Duel.GetFieldGroup(tp,0,LOCATION_MZONE):Iter() do t[#t+1]=tc:GetRealFieldID() end
	table.sort(t)
	return table.concat(t,",")
end
function s.track(e,tp,st)
	local a=Duel.GetAttacker()
	if not a then return end
	if a==e:GetHandler() then st.other=nil return end
	if a:IsControler(tp) then
		st.other={card=a,fid=a:GetRealFieldID(),cnt=a:GetAttackedCount(),sig=oppsig(tp),turn=Duel.GetTurnCount()}
	end
end
--another monster's attack counts unless it was a replay it did not make: still on the field, never reached the Damage Step, and the opponent's monsters changed
function s.nobetween(st)
	local o=st.other
	if not o or o.turn~=Duel.GetTurnCount() then return true end
	local a=o.card
	return a:IsLocation(LOCATION_MZONE) and a:GetRealFieldID()==o.fid and a:GetAttackedCount()==o.cnt
		and Duel.GetAttacker()~=a and oppsig(a:GetControler())~=o.sig
end
function s.spcost(e,c,tp)
	return Duel.CheckReleaseGroupCost(tp,Card.IsRace,1,false,nil,nil,RACE_DRAGON)
end
function s.spcop(e,tp,eg,ep,ev,re,r,rp)
	local g=Duel.SelectReleaseGroupCost(tp,Card.IsRace,1,1,false,nil,nil,RACE_DRAGON)
	Duel.Release(g,REASON_EFFECT)
end
